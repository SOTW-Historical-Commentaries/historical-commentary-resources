const assert=require('node:assert/strict');
require('../commentary-verse-nav.js');
const {chapterSteps}=globalThis.SOTWCommentaryVerseNav;
function check(routes,verse,prev,next){
 const at=v=>{assert(v>0&&v<=routes.length);return routes[v-1]};
 assert.deepEqual(chapterSteps(verse,routes.length,at),{'-1':prev,1:next});
}
check([[],[],[]],2,null,null);
check([['a'],['a'],[],[],['b']],2,null,5);
check([['a'],['a'],[],[],['b']],5,1,null);
check([['a'],['a','b'],['a'],['c']],2,1,4);
check([['a'],['a','b'],['a'],['c']],4,2,null);
check([['a','b'],['b'],['b'],['c']],1,null,4);
check([['a'],['a'],['a']],2,null,null);
check([['a'],['b'],['c']],2,1,3);
console.log('PASS chapter edges, intro only, sparse, overlapping and stacked entries');
