/* Scripture chapter-boundary controls for both branded readers.
   Uses only the reader's published Bible inventory and existing load functions. */
(()=>{
"use strict";
let busy=false;
function neighbor(direction){
 const index=BOOKS.findIndex(book=>book.code===state.book);
 if(index<0)return null;
 const current=BOOKS[index],nextChapter=state.chapter+direction;
 if(nextChapter>=1&&nextChapter<=current.chapterCount)
  return {book:current,chapter:nextChapter};
 const next=BOOKS[index+direction];
 return next?{book:next,chapter:direction<0?next.chapterCount:1}:null;
}
async function open(target,origin){
 if(busy||!target||origin!==state.book+"."+state.chapter||
    !state.bible||state.bible.book_code!==state.book||
    Number(state.bible.chapter)!==state.chapter||
    state.bible.edition_id!==state.edition)return;
 busy=true;
 readerView.querySelectorAll(".chapter-boundary button").forEach(button=>button.disabled=true);
 const edition=state.edition,sameBook=state.book===target.book.code;
 try{
  modernStudyVerse=0;betaCloseSheet();modernPendingJump=null;
  state.book=target.book.code;state.chapter=target.chapter;state.verse=1;
  document.getElementById("book").value=state.book;
  if(sameBook){
   document.getElementById("chapter").value=String(state.chapter);
   await loadChapter(true);
  }else await loadBook(false);
  // Never claim a successful navigation if source/index/edition verification failed.
  if(state.book!==target.book.code||state.chapter!==target.chapter||
     state.edition!==edition||state.bible?.book_code!==target.book.code||
     Number(state.bible.chapter)!==target.chapter||
     state.bible.edition_id!==edition)return;
  modernStudyVerse=0;betaCloseSheet();
  modernProgrammaticScroll=true;readerView.scrollTop=0;
  requestAnimationFrame(()=>{
   modernProgrammaticScroll=false;modernGesture.moved=false;modernGesture.scrollTime=0;
  });
  readerView.querySelector(".reader-verse")?.focus({preventScroll:true});
 }finally{
  busy=false;
  readerView.querySelectorAll(".chapter-boundary button").forEach(button=>button.disabled=false);
 }
}
function control(direction){
 const target=neighbor(direction);
 if(!target)return null; // Genesis 1 has no previous, Revelation 22 no next.
 const position=direction<0?"start":"end";
 const nav=document.createElement("nav");
 nav.className="chapter-boundary chapter-boundary-"+position;
 nav.setAttribute("aria-label",direction<0?"Previous chapter navigation":"Next chapter navigation");
 const button=document.createElement("button");
 button.type="button";button.className=direction<0?"chapter-previous":"chapter-next";
 button.disabled=busy;
 const name=target.book.name+" "+target.chapter;
 button.textContent=direction<0?"‹ "+name:name+" ›";
 button.setAttribute("aria-label",(direction<0?"Previous chapter: ":"Next chapter: ")+name);
 const origin=state.book+"."+state.chapter;
 button.addEventListener("click",()=>open(target,origin));
 nav.append(button);return nav;
}
function decorate(){
 if(!state.bible||state.bible.book_code!==state.book||
    Number(state.bible.chapter)!==state.chapter||
    !readerView.querySelector(".reader-verse")||
    readerView.querySelector(".chapter-boundary"))return;
 const previous=control(-1),next=control(1);
 if(previous)readerView.prepend(previous);
 if(next)readerView.append(next);
}
const precedingRender=renderBible;
renderBible=function(...args){
 const result=precedingRender.apply(this,args);
 decorate();return result;
};
decorate();
})();
