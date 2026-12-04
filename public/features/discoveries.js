import { h, useState, Button, Field, inputField, options } from "../shared/ui.js";
import { readPhoto, PhotoField } from "../shared/photos.js";
import { api } from "../shared/api.js";
import { ClaimShop } from "./shop-claims.js";
import {categories} from "./shops.js";
import { AccessReports } from "./accessibility.js";
import { PartnerCoupons, partnerOffers } from "./coupons.js";
import { DiscoveryCover } from "./discovery-cover.js";
import { ShopLocation } from "./shop-location.js";
import {VisitGuide} from './discovery-guide.js';
import { ShopSummary, RelatedShops } from './shop-guide.js';
import { useEditorialMotion } from './editorial-motion.js';
import { ShopBusinessInfo, ShopMenu, ShopInformationEditor } from './shop-information.js';
import { Participation } from './participation.js';

function RecommendationForm({shops,shop,post,onWrite,refreshGems,refreshShops,close,busy}){
  const [choice,setChoice]=useState(String(shop?.id||shops[0]?.id||'new'));
  async function save(e){
    e.preventDefault(); const data=new FormData(e.currentTarget);
    onWrite(async()=>{
      const body=Object.fromEntries(data);delete body.file;
      body.shopId=Number(choice);body.id=post?.id;body.photo=await readPhoto(data.get('file'))||post?.photo||'';
      await api('/gems/post',body);await Promise.all([refreshShops(),refreshGems()]);close();
    });
  }
  return h('form',{className:'gem-form',onSubmit:save},h('h2',null,post?'내 추천 수정':'가게 추천하기'),
    !post && h(Field,{label:'추천할 가게'},h('select',{value:choice,onChange:e=>setChoice(e.target.value)},
      shops.map(s=>h('option',{key:s.id,value:s.id},s.district+' · '+s.name)),h('option',{value:'new'},'새 가게 등록'))),
    !post && choice==='new' && h(React.Fragment,null,inputField('가게 이름','name',60),inputField('동네','district',32),inputField('주소','address',90),h(Field,{label:'업종'},h('select',{name:'category'},options(categories)))),
    inputField('한 줄 추천','headline',65,post?.headline),inputField('왜 숨은 보석인가요?','reason',500,post?.reason,true),
    h(PhotoField),h('div',{className:'gem-actions'},h(Button,{type:'submit',disabled:busy},'추천 저장'),h(Button,{variant:'secondary',onClick:close},'닫기')));
}
function ReactionButton({p,onWrite,refreshGems,busy,kind,label,pressed}){
  return h('button',{className:'react-chip',type:'button',disabled:busy,'aria-pressed':!!pressed,onClick:()=>onWrite(async()=>{
    await api(p.shop_card?'/gems/shop/react':'/gems/react',p.shop_card
      ?{shopId:p.shop_id,kind,on:!pressed}:{id:p.id,kind,on:!pressed});
    await refreshGems();
  })},label);
}
function ReactionButtons({p,...props}){
  return h('div',{className:'gem-actions'},
    h(ReactionButton,{...props,p,kind:'want',label:'가보고 싶어요 '+p.want,pressed:p.saved}),
    h(ReactionButton,{...props,p,kind:'visited',label:'저도 가봤어요 '+p.visited,pressed:p.been}));
}
const photoThemes = {
  '음식점': {image:'editorial-jeon.jpg', alt:'철판 위에서 노릇하게 익는 전'},
  '옷수선': {image:'atelier.jpg', alt:'수선 작업대 위의 재봉틀과 옷감'},
  '책방': {image:'bookshop.jpg', alt:'책이 빼곡하게 꽂힌 동네 서가'},
  '카페': {image:'editorial-coffee.jpg', alt:'드리퍼에 물을 붓는 바리스타의 손'}
};
const collageSlots = [
  ['음식점','center'], ['옷수선','sewing'], ['책방','books'], ['카페','coffee']
];
const detailPhotos = [
  ['one','editorial-thread.jpg'], ['two','editorial-pages.jpg'], ['three','editorial-beans.jpg']
];

function ShopPhoto({shop, post, slot, selectShop}) {
  const theme=photoThemes[shop.category] || {image:'alley-cover.jpg', alt:'저녁의 동네 골목'};
  const [failed,setFailed]=useState('');
  const photo=post.photo && post.photo!==failed ? post.photo : '';
  return h('button',{type:'button', className:'collage-photo'+(slot?' collage-'+slot:''),
    onClick:()=>selectShop(shop),'aria-label':shop.name+' 상세 보기'},
    h('span',{className:'collage-picture'},h('img',{
      src:photo||'/images/'+theme.image, alt:photo?shop.name+' 추천 사진':'업종 이미지 · '+theme.alt,
      loading:'lazy', decoding:'async', onError:photo?()=>setFailed(photo):undefined
    })),
    h('span',{className:'collage-caption'},h('small',null,shop.district+' · '+shop.category),h('strong',null,shop.name)));
}

function ShopCollage({entries,query,selectShop,clearSearch,sectionRef}) {
  const featured=[], rest=entries.slice();
  if (!query && entries.length>=collageSlots.length) {
    for (const [category,slot] of collageSlots) {
      const index=rest.findIndex(entry=>entry.shop.category===category);
      if(index>=0) featured.push({...rest.splice(index,1)[0],slot});
    }
  }
  const staged=featured.length===collageSlots.length;
  const results=staged?rest:entries;
  return h('section',{className:'shop-collection',ref:sectionRef,tabIndex:-1,'aria-label':'가게 사진 둘러보기'},
    query && h('div',{className:'collage-query'},h('p',{role:'status'},'“'+query+'” 검색 결과 '+entries.length+'곳'),
      h('button',{type:'button',onClick:clearSearch},'검색 지우기')),
    staged && h('div',{className:'collage-stage'},
      featured.map(entry=>h(ShopPhoto,{key:entry.shop.id,...entry,selectShop})),
      detailPhotos.map(([position,file])=>h('img',{key:file,className:'collage-detail detail-'+position,src:'/images/'+file,
        alt:'','aria-hidden':true,loading:'lazy',decoding:'async'}))),
    results.length>0 && h('div',{className:staged?'collage-extras':'collage-results'},
      results.map(entry=>h(ShopPhoto,{key:entry.shop.id,...entry,selectShop}))),
    !entries.length && h('p',{className:'collage-empty'},query?'다른 가게 이름이나 동네, 메뉴로 검색해 보세요.':'아직 등록된 가게가 없어요.'));
}

function DiscoveryFeed(props){
  const {gems,shops,selectShop,onWrite}=props;
  const [query,setQuery]=useState(''),[form,setForm]=useState(false);
  const [searchText,setSearchText]=useState('');
  const motionRoot=React.useRef(null);
  const [motionPreference,setMotionPreference]=useState(null);
  const [reducedMotion,setReducedMotion]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  React.useEffect(()=>{
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setReducedMotion(preference.matches);
    preference.addEventListener('change',update);
    return ()=>preference.removeEventListener('change',update);
  },[]);
  const motionPaused=motionPreference===false||(motionPreference===null&&reducedMotion);
  const forceMotion=motionPreference===true;
  useEditorialMotion(motionRoot,{active:props.active!==false,paused:motionPaused,forceMotion});
  const feedHeading=React.useRef(null);
  function browseRecommendations(){
    feedHeading.current.focus({preventScroll:true});
    feedHeading.current.scrollIntoView({block:'start'});
  }
  function showDirectory(term){
    setQuery(term);setSearchText(term);
    browseRecommendations();
  }
  function openRecommendation(){
    onWrite(async()=>{setForm(true);requestAnimationFrame(()=>{
      const target=motionRoot.current?.querySelector('.gem-form');
      target?.scrollIntoView({block:'start',behavior:'smooth'});
      target?.querySelector('select,input')?.focus({preventScroll:true});
    });});
  }
  const normalizedQuery=query.trim().toLowerCase();
  const entries=[];
  for (const post of gems.cards||[]) {
    const shop=shops.find(item=>item.id===post.shop_id);
    if(!shop) continue;
    if(normalizedQuery) {
      const words=[shop.name, shop.district, shop.category, shop.description,
        ...(shop.business?.menu||[]).map(item=>item.name),
        ...gems.posts.filter(item=>item.shop_id===shop.id).flatMap(item=>[item.headline,item.reason])];
      if(!words.some(word=>String(word||'').toLowerCase().includes(normalizedQuery))) continue;
    }
    entries.push({shop,post});
  }
  return h('section',{className:'discovery neighborhood-gazette',ref:motionRoot},
    h(DiscoveryCover,{searchText,onSearchTextChange:setSearchText,onSearch:showDirectory,onBrowse:()=>showDirectory(''),
      onMap:props.browseMap,active:props.active,paused:motionPaused,forceMotion,onToggleMotion:()=>setMotionPreference(motionPaused)}),
    h(ShopCollage,{entries,query,selectShop,clearSearch:()=>showDirectory(''),sectionRef:feedHeading}),
    form && h(RecommendationForm,{...props,close:()=>setForm(false)}),
    h(Participation,{onRecommend:openRecommendation,onReport:()=>props.openAccessReport('')}),
    h(VisitGuide,{onBrowse:browseRecommendations,onMap:props.browseMap}));
}
function GemProfile(props){
  const {shop,gems,onBack,onWrite,refreshGems}=props;
  const [edit,setEdit]=useState(null);
  const shopCard=gems.cards?.find(card=>card.shop_id===shop.id);
  const partnerCount=partnerOffers(gems,props.shops,shop).length;
  function showCoupons(){
    const panel=document.getElementById('neighbor-coupons');
    if(panel){
      panel.focus({preventScroll:true});
      panel.scrollIntoView({block:'start'});
    }
  }
  function showLocation(){
    const panel=document.getElementById('shop-location');
    if(panel){panel.focus({preventScroll:true});panel.scrollIntoView({block:'start'});}
  }
  return h('section',{className:'gem-profile'},h(Button,{variant:'text',onClick:onBack},'목록으로'),h('p',{className:'eyebrow'},shop.district+' · '+shop.category),h('h1',null,shop.name),
    h('div',{className:'shop-visit-links'},
      h('p',{className:'muted'},shop.address||shop.description),
      h('button',{type:'button',className:'coupon-shortcut','aria-controls':'shop-location',onClick:showLocation},'위치 보기'),
      h('button',{type:'button',className:'coupon-shortcut',onClick:()=>props.openWallet(shop.id)},'이 가게 쿠폰 보기'),
      partnerCount>0 && h('button',{type:'button',className:'coupon-shortcut','aria-controls':'neighbor-coupons',onClick:showCoupons},
        '옆가게 쿠폰 '+partnerCount+'곳')),
    h(ShopSummary,{shop,gems}),
    shopCard && h(ReactionButtons,{...props,p:shopCard}),
    h(ShopBusinessInfo,{shop}),h(ShopMenu,{shop}),h(ShopInformationEditor,props),
    h(AccessReports,props),
    h(PartnerCoupons,props),
    h(ShopLocation,{shop}),
    h('h2',null,'주민의 추천'),
    gems.posts.filter(p=>p.shop_id===shop.id&&!p.catalog_post).map(p=>h('article',{className:'gem-note',key:p.id},p.photo&&h('img',{className:'note-img',src:p.photo,alt:shop.name+' 추천 사진'}),
      h('h3',null,p.headline),h('p',null,p.reason),h('small',null,(p.owner_post?'점주 소개 · ':'추천 · ')+p.nickname),h(ReactionButtons,{...props,p}),
      !!p.mine && h('div',{className:'gem-actions'},h(Button,{variant:'text',onClick:()=>setEdit(p)},'수정'),h(Button,{variant:'text',onClick:()=>onWrite(async()=>{
        if(window.confirm('내 추천글을 삭제할까요?')){await api('/gems/remove',{id:p.id});await refreshGems();}
      })},'삭제')))),
    h(Button,{variant:'secondary',onClick:()=>onWrite(async()=>setEdit({}))},'이 가게 추천하기'),
    edit && h(RecommendationForm,{...props,post:edit.id?edit:null,close:()=>setEdit(null)}),
    h(ClaimShop,props),h(RelatedShops,props));
}

export { DiscoveryFeed, GemProfile };
