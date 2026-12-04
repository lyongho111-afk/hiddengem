const coupon = side => side + '-' + crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();

const redemptionAmounts = 'purchase_amount, discount_amount, purchase_amount - discount_amount AS payable_amount';
const visitorCouponFields = `proposal_id, target_shop, target_name, issuer_name,
  COALESCE(issuer_shop, (
    SELECT CASE WHEN p.receiver=target_shop THEN p.sender WHEN p.sender=target_shop THEN p.receiver END
    FROM proposals p WHERE p.id=visitor_coupons.proposal_id AND p.room=visitor_coupons.room
  )) AS issuer_shop,
  code, benefit, issued_at, expires_at, used_at, ${redemptionAmounts},
  CASE WHEN used_at IS NOT NULL THEN 'used'
       WHEN expires_at <= CURRENT_TIMESTAMP THEN 'expired'
       ELSE 'available' END AS status`;

function visitorCouponDetails(row, catalog) {
  const {issuer_name, target_name, ...ticket} = row;
  return {...ticket,
    issuer:issuer_name || catalog.find(item=>item.id===ticket.issuer_shop)?.name || null,
    store:target_name || catalog.find(item=>item.id===ticket.target_shop)?.name || null};
}

async function handleCoupons({ db, room, author, shop, catalog, path, body, write }) {
  if(!write && path==='/api/coupons'){
    const data=await db.prepare(`SELECT ${visitorCouponFields} FROM visitor_coupons WHERE room=? AND member_id=? ORDER BY id DESC`).bind(room,author).all();
    return json(data.results.map(c=>visitorCouponDetails(c,catalog)));
  }
  if(write && path==='/api/coupons/issue'){
    if ('purchaseAmount' in body || 'discountAmount' in body) return fail('결제 금액과 할인액은 사용처 점주가 쿠폰 사용 시 확인해요.');
    const p=await db.prepare("SELECT sender,receiver FROM proposals WHERE room=? AND id=? AND status='accepted'").bind(room,Number(body.proposalId)).first();
    const target=catalog.find(s=>s.id===body.shopId);
    if(!p || !target?.claimed || !target.benefit.trim() || ![p.sender,p.receiver].includes(target.id))return fail('발급할 수 없는 제휴 혜택입니다.',409);
    if(shop && [p.sender,p.receiver].includes(shop.id))return fail('제휴에 참여한 점주는 손님 쿠폰을 받을 수 없어요.',403);
    const issuerId=target.id===p.sender?p.receiver:p.sender;
    const issuer=catalog.find(item=>item.id===issuerId);
    await db.prepare(`INSERT INTO visitor_coupons(room,proposal_id,member_id,target_shop,code,benefit,issuer_shop,issuer_name,target_name,expires_at)
                      VALUES(?,?,?,?,?,?,?,?,?,datetime('now','+30 days'))
                      ON CONFLICT(room,proposal_id,member_id,target_shop) DO NOTHING`)
      .bind(room,body.proposalId,author,target.id,coupon('G'),target.benefit,issuerId,issuer?.name ?? null,target.name).run();
    const issued=await db.prepare(`SELECT ${visitorCouponFields} FROM visitor_coupons WHERE room=? AND proposal_id=? AND member_id=? AND target_shop=?`).bind(room,body.proposalId,author,target.id).first();
    return json(visitorCouponDetails(issued,catalog));
  }
  if (write && path === '/api/coupons/lookup') {
    if (!shop) return fail('사용처의 승인된 점주만 쿠폰을 확인할 수 있어요.',403);
    const code=String(body.code || '').trim().toUpperCase();
    if (!/^G-[A-F0-9]{12}$/.test(code)) return fail('옆가게 쿠폰 코드를 확인해 주세요.');
    const ticket=await db.prepare(`SELECT ${visitorCouponFields} FROM visitor_coupons WHERE room=? AND target_shop=? AND code=?`)
      .bind(room,shop.id,code).first();
    return ticket ? json(visitorCouponDetails(ticket,catalog)) : fail('이 매장에서 발급 내역을 확인할 수 없는 쿠폰이에요.',404);
  }
  if (write && path === '/api/coupons/redeem') {
    if(!shop)return fail('혜택을 제공하는 매장의 승인된 점주만 사용 확인할 수 있어요.',403);
    const code = String(body.code || '').trim().toUpperCase();
    const {purchaseAmount, discountAmount} = body;
    const hasAmounts = purchaseAmount !== undefined || discountAmount !== undefined;
    if(/^G-[A-F0-9]{12}$/.test(code)){
      if (hasAmounts && (!Number.isSafeInteger(purchaseAmount) || purchaseAmount < 1 || purchaseAmount > 100000000 ||
          !Number.isSafeInteger(discountAmount) || discountAmount < 1 || discountAmount > purchaseAmount)) {
        return fail('구매금액은 1원~1억원, 할인액은 구매금액 이내의 양의 정수로 입력해 주세요.');
      }
      const used=await db.prepare(`UPDATE visitor_coupons SET used_at=CURRENT_TIMESTAMP, purchase_amount=?, discount_amount=?
                                   WHERE room=? AND code=? AND target_shop=? AND used_at IS NULL
                                   AND (expires_at IS NULL OR expires_at>CURRENT_TIMESTAMP)
                                   RETURNING benefit,used_at,${redemptionAmounts}`)
        .bind(purchaseAmount ?? null, discountAmount ?? null, room, code, shop.id).first();
      return used?json({shop:shop.name,...used}):fail('사용처, 유효기간 또는 사용 완료 여부를 다시 확인해 주세요.',409);
    }
    if (!/^[AB]-[A-F0-9]{12}$/.test(code)) return fail('코드를 확인해 주세요.');
    if (hasAmounts) return fail('이전 제휴 코드는 금액 입력 없이 사용 확인해 주세요.');
    const a = code.startsWith('A-');
    const [own,other,allowed,issuer] = a ? ['used_a','used_b','receiver','sender'] : ['used_b','used_a','sender','receiver'];
    const sql = "UPDATE proposals SET "+own+"=1, status=CASE WHEN "+other+"=1 THEN 'completed' ELSE 'accepted' END WHERE room=? AND "+(a?'code_a':'code_b')+"=? AND "+own+"=0 AND status='accepted' AND (?=0 OR "+allowed+"=?) RETURNING status, "+issuer+" AS issuer, used_a+used_b AS count";
    const row = await db.prepare(sql).bind(room,code,shop?.id || 0,shop?.id || 0).first();
    return row ? json({status:row.status,count:row.count,shop:catalog.find(s=>s.id===row.issuer).name}) : fail('사용할 수 없는 코드예요.',409);
  }
  return fail('요청을 찾을 수 없어요.',404);
}
