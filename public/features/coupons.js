import { h, useEffect, useState, Button } from "../shared/ui.js";
import { dayKST } from "../shared/dates.js";
import { api } from "../shared/api.js";
import { ShopStampSummary, StampWallet } from "./stamp-wallet.js";
import { CouponDetails, CouponImage, PaymentFields, paymentValues, won } from "./coupon-ticket.js";
import { CouponScanner } from "./coupon-scanner.js";

function partnerOffers(gems, shops, shop) {
  return gems.partners
    .filter(pair => pair.sender === shop.id || pair.receiver === shop.id)
    .map(pair => ({
      id: pair.id,
      store: shops.find(s => s.id === (pair.sender === shop.id ? pair.receiver : pair.sender))
    }))
    .filter(offer => offer.store?.claimed && offer.store.benefit?.trim());
}

function PartnerCoupons({gems, shops, shop, session, selectShop, busy, onWrite, openWallet, showEmpty = false}) {
  const offers = partnerOffers(gems, shops, shop);
  if (!offers.length && !showEmpty) return null;

  function issue(offer) {
    onWrite(async () => {
      await api('/coupons/issue', {proposalId: offer.id, shopId: offer.store.id});
      openWallet();
    });
  }

  return h('section', {className:'gem-note partner-coupons', id:'neighbor-coupons', tabIndex:-1},
    h('h2', null, '옆가게 쿠폰'),
    !offers.length && h('p', null, '현재 '+shop.name+'에서 받을 수 있는 옆가게 쿠폰은 없어요.'),
    offers.map(offer => {
      const partner = offer.store;
      const isPartner = session.shop?.id === shop.id || session.shop?.id === partner.id;
      return h('article', {key:offer.id, className:'coupon-offer'},
        h(Button, {variant:'text', onClick:() => selectShop(partner)}, partner.name),
        h('p', null, partner.benefit),
        !isPartner && h(Button, {disabled:busy, onClick:() => issue(offer)},
          partner.name+'에서 쓸 쿠폰 받기'));
    }));
}

function ShopCouponPanel(props) {
  const {shop, shops, session, openWallet} = props;
  const userId = session.user?.id;
  return h('div', {className:'shop-coupon-panel'},
    h(ShopStampSummary, {key:userId || 'guest', shop, session, onSignIn:props.onSignIn, busy:props.busy}),
    userId && h(IssuedCoupons, {key:userId, userId, shops, redeemAt:shop.id}),
    h('div', {className:'shop-coupon-partners'}, h(PartnerCoupons, {...props, showEmpty:true})),
    h('button', {className:'shop-coupon-wallet', type:'button', onClick:()=>openWallet(shop.id)}, '내 활동에서 쿠폰함 열기'));
}

function CouponWallet({session, onSignIn, busy, onVisit, shops, initialShopId}) {
  const userId = session.user?.id;
  return h('div', {className:'my-coupons'},
    userId ? h(IssuedCoupons, {key:'tickets-'+userId, userId, shops, onVisit})
      : h('p', {className:'coupon-wallet-hint'}, '가게 상세에서 받은 옆가게 쿠폰은 여기서 QR로 보여줄 수 있어요.'),
    h(StampWallet, {key:userId || 'guest', userId, ownShopId:session.shop?.id, shops, initialShopId, onSignIn, busy}));
}

function IssuedTicket({ticket, onVisit}) {
  const [open,setOpen] = useState(false);
  const available = ticket.status==='available';
  const status = available ? '사용 가능' : ticket.used_at ? '사용 완료 · '+dayKST(ticket.used_at) : '기간 만료';
  return h('article',{className:'gem-note wallet-ticket issued-ticket'+(available?'':' spent')},
    h('header',null,h('h4',null,ticket.store), h('span',{className:'coupon-state'},status)),
    h('p',{className:'coupon-benefit'},ticket.benefit),
    h(CouponDetails,{ticket}),
    available && h('button',{type:'button',className:'coupon-qr-toggle','aria-expanded':open,onClick:()=>setOpen(!open)},open?'QR 접기':'QR 보기'),
    available && open && h(CouponImage,{ticket}),
    onVisit && h(Button,{variant:'text',onClick:()=>onVisit(ticket.target_shop)},'사용 매장 가는 길'));
}

function IssuedCoupons({userId, shops, onVisit, redeemAt}) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true, loading = false;
    async function refresh() {
      if (document.hidden || loading) return;
      loading = true;
      try {
        const result = await api('/coupons');
        if (active) {setItems(result); setError('');}
      } catch (e) {
        if (active) setError(e.message);
      } finally { loading = false; }
    }
    refresh();
    const timer = setInterval(refresh, 5000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [userId]);

  if (!items && error) return h('p', {role:'alert'}, '옆가게 쿠폰을 불러오지 못했어요. '+error);
  if (!items) return h('p', {role:'status'}, '받은 옆가게 쿠폰을 확인하는 중이에요.');
  const coupons = redeemAt === undefined ? items : items.filter(c=>c.target_shop===redeemAt && c.status==='available');
  if (!coupons.length && redeemAt!==undefined) return null;
  const shopIds = new Set(shops.map(shop=>shop.id));
  return h('section', {className:'issued-coupons'},
    h('h3', null, redeemAt === undefined ? '받은 옆가게 쿠폰' : '이 가게에서 쓸 수 있는 쿠폰'),
    error && h('p',{role:'alert'},'최근 사용 상태를 확인하지 못했어요. '+error),
    !coupons.length && h('p',{className:'coupon-wallet-hint'},'아직 받은 옆가게 쿠폰이 없어요. 제휴 가게 상세에서 쿠폰을 받으면 여기에서 QR을 열 수 있어요.'),
    coupons.map(ticket=>h(IssuedTicket,{key:ticket.code,ticket,onVisit:shopIds.has(ticket.target_shop)?onVisit:undefined})));
}

function StoreRedemption({shop, busy}) {
  const [code,setCode]=useState('');
  const [ticket,setTicket]=useState(null);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [pending,setPending]=useState(false);
  const lock=React.useRef(false);
  const disabled=busy || pending;

  async function lookup(input) {
    if (lock.current || busy) return;
    const clean=input.trim().toUpperCase();
    setTicket(null); setMessage(''); setError(''); setCode(clean);
    if (!/^[GAB]-[A-F0-9]{12}$/.test(clean)) {setError('쿠폰에 적힌 코드를 확인해 주세요.');return;}
    if (/^[AB]-/.test(clean)) {setTicket({code:clean,legacy:true,status:'available'});return;}
    lock.current=true; setPending(true);
    try { setTicket(await api('/coupons/lookup',{code:clean})); }
    catch (err) { setError(err.message); }
    finally { lock.current=false; setPending(false); }
  }
  async function redeem(event) {
    event.preventDefault();
    if (lock.current || busy || ticket?.status!=='available') return;
    lock.current=true; setPending(true); setError('');
    try {
      const details=ticket.legacy?{}:paymentValues(event.currentTarget);
      const used=await api('/coupons/redeem',{code:ticket.code,...details});
      const amount=used.payable_amount==null?'':' 할인 '+won(used.discount_amount)+', 결제 '+won(used.payable_amount)+'.';
      setMessage(shop.name+'에서 쿠폰 사용을 완료했어요.'+amount); setTicket(null); setCode('');
    } catch (err) {setError(err.message);}
    finally {lock.current=false;setPending(false);}
  }
  return h('section', {className:'activity-section shop-redemption'},
    h('h2',null,'매장 사용 확인'), h('p',null,shop.name+'에서 사용할 쿠폰을 확인해 주세요.'),
    !ticket && h(React.Fragment,null,
      h(CouponScanner,{onCode:lookup,disabled}),
      h('form',{className:'coupon-manual',onSubmit:e=>{e.preventDefault();lookup(code);}},
        h('label',null,'쿠폰 코드 직접 입력',h('input',{value:code,onChange:e=>setCode(e.target.value),disabled,
          placeholder:'G-XXXXXXXXXXXX',required:true,maxLength:20,autoCapitalize:'characters',spellCheck:false})),
        h(Button,{type:'submit',variant:'secondary',disabled},pending?'확인 중…':'쿠폰 조회'))),
    ticket && h('form',{className:'coupon-review',onSubmit:redeem},
      h('h3',null,ticket.legacy?'이전 제휴 쿠폰':ticket.benefit),
      ticket.legacy ? h('p',null,shop.name+'에서 이 코드를 사용할지 확인해 주세요.') : h(CouponDetails,{ticket}),
      h('p',null,'쿠폰 코드 '+ticket.code),
      ticket.status==='available' && !ticket.legacy && h(PaymentFields),
      ticket.status==='available' ? h(Button,{disabled,type:'submit'},pending?'처리 중…':'이 매장에서 사용 확정')
        : h('p',{role:'status'},ticket.status==='used'?'이미 사용한 쿠폰이에요.':'사용 기한이 지난 쿠폰이에요.'),
      h(Button,{variant:'secondary',disabled,onClick:()=>{setTicket(null);setCode('');}},'다른 쿠폰 확인')),
    error && h('p',{role:'alert',className:'coupon-feedback'},error),
    message && h('p',{role:'status',className:'coupon-feedback'},message));
}

export { partnerOffers, PartnerCoupons, ShopCouponPanel, CouponWallet, StoreRedemption };
