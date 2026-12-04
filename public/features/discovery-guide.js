import { h } from '../shared/ui.js';

const questions = [
  ['어떤 가게를 추천하면 좋을까요?', '친구에게 알려 주고 싶은 동네 가게를 추천해 주세요. ‘내 단골 가게 추천하기’에서 가게를 고르고, 즐겨 찾는 메뉴나 다시 방문하는 이유를 적어 주세요.'],
  ['가게 입구에 계단이나 경사로가 있는지 볼 수 있나요?', '‘가는 길’에서 가게를 누르면 입구 사진을 볼 수 있어요. 거리뷰는 촬영 당시의 모습이에요. 주민이 남긴 현장 기록이 있다면 확인 날짜도 함께 살펴보세요.'],
  ['도장은 어떻게 모으고 쓰나요?', '‘내 활동 → 내 쿠폰’에서 결제할 가게의 코드를 보여 주세요. 구매 한 건에 도장 1개가 쌓여요. 같은 가게에서 모은 도장 10개를 쓰면 다음 방문 때 한 번 할인받아요. 가게별로 모은 도장과 할인 혜택도 여기에서 확인할 수 있어요.'],
  ['가게 위치와 주차 안내는 어디에 있나요?', '‘지도’에서 가게 이름을 검색하면 주소와 찾아가는 길을 볼 수 있어요. 주차 안내는 ‘가는 길’의 가게 카드에서 확인하세요.'],
  ['우리 가게가 이미 올라와 있어요. 어떻게 관리하나요?', '가게 상세에서 ‘점주 연결 신청’을 눌러 주세요. 운영자가 매장을 확인하고 승인하면 ‘내 활동 → 매장 도장 관리’에서 재방문 할인 혜택을 등록할 수 있어요.']
];
function VisitGuide({ onBrowse, onMap }) {
  return h('section',{className:'visit-guide','aria-labelledby':'visit-guide-title'},
    h('div',{className:'editorial-rule'},h('span',null,'처음 만나는 숨은 보석'),h('span',null,'BEFORE YOUR VISIT')),
    h('div',{className:'visit-guide-layout'},
      h('div',{className:'visit-guide-intro'},h('h2',{id:'visit-guide-title'},'좋은 발견이',h('span',null,'좋은 방문이 되도록.')),
        h('p',null,'길을 찾고 입구를 살핀 뒤,',h('br'),'다시 찾고 싶은 가게에 도장을 모아보세요.'),
        h('div',{className:'visit-guide-actions'},h('button',{type:'button',onClick:onBrowse},'이웃의 추천 보기'),h('button',{type:'button',onClick:onMap},'지도에서 찾아보기'))),
      h('div',{className:'visit-questions'},questions.map(([title,answer])=>h('details',{key:title},h('summary',null,title),h('p',null,answer))))));
}
export {VisitGuide};
