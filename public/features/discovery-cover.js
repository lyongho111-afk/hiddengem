import {h} from '../shared/ui.js';
import {NightScene} from './night-scene.js';

function DiscoveryCover({searchText,onSearchTextChange,onSearch,onBrowse,onMap,active=true,paused=false,forceMotion=false,onToggleMotion}) {
  return h('header',{className:'night-cover gem-cover field-cover','data-gem-motion':paused?'paused':'running'},
    h(NightScene,{paused,active,forceMotion}),
    h('div',{className:'gem-cover-art','aria-hidden':true},
      h('img',{src:'/images/coupon-alley-cover.jpg',alt:'',width:1672,height:941,fetchPriority:'high'})),
    h('div',{className:'night-cover-inner'},
      h('div',{className:'night-edition'},
        h('button',{type:'button',className:'cover-motion-toggle','aria-label':paused?'모션 재생':'모션 일시정지',
          title:paused?'모션 재생':'모션 일시정지',onClick:onToggleMotion},
          h('span',{className:paused?'play-icon':'pause-icon','aria-hidden':true}))),
      h('div',{className:'night-cover-main'},
        h('div',{className:'night-cover-title'},
          h('h1',null,h('span',null,'골목의 숨은 보석')),
          h('p',{className:'hero-subtitle'},'부평의 전집부터 횡성의 작은 책방까지.'),
          h('form',{className:'cover-search',role:'search','aria-label':'가게 검색',onSubmit:event=>{
            event.preventDefault();
            onSearch(searchText.trim());
          }},
            h('input',{type:'search','aria-label':'가게 이름, 동네 또는 메뉴',placeholder:'가게 이름, 동네, 메뉴로 검색',enterKeyHint:'search',
              value:searchText,onChange:event=>onSearchTextChange(event.target.value)}),
            h('button',{type:'submit','aria-label':'검색'},h('span',{className:'cover-search-icon','aria-hidden':true}))),
          h('div',{className:'gem-cover-actions cover-search-links'},
            h('button',{type:'button',className:'night-map-link',onClick:onBrowse},'전체 가게 보기'),
            h('button',{type:'button',className:'night-map-link',onClick:onMap},'지도에서 찾기'))))));
}
export {DiscoveryCover};
