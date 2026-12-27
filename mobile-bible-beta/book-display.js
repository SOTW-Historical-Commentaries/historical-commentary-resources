// Presentation only. Keep lookup, routing and source references canonical.
(()=>{
 const groups=[
  ['GEN EXO LEV NUM DEU','MAT MRK LUK JHN'],
  ['JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST','ACT'],
  ['JOB PSA PRO ECC SNG','ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH'],
  ['ISA JER LAM EZK DAN','1TI 2TI TIT PHM'],
  ['HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL','HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV']
 ];
 const labels={EXO:'EX',RUT:'RTH',PRO:'PRV',SNG:'SOS',EZK:'EZE',JOL:'JOE',OBA:'OBD',NAM:'NAH',JHN:'JN',JAS:'JAM'};
 const books=new Map();
 groups.forEach((parts,group)=>{
  for(const code of parts.join(' ').split(' '))books.set(code,Object.freeze({label:labels[code]||code,group}));
 });
 globalThis.readerBookDisplay=code=>books.get(code);
})();
