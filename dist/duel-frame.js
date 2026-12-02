"use strict";

const DuelFrameV1=(()=>{
  const fields=[
    "kind","team","x","y","hp","maxHp","r","face","walk","flash","arrivalUntil","recall","tier","lane",
    "name","index","level","extra","ranged","shield","rapid","range","frost","seedMark","windup","lastTarget",
    "cd","stats","damagedUntil","xp",
    "gold","wardAt","respawn","bonuses","gear","heat","heatUntil","focusHits","focusUntil","protectAt",
    "slow","root","haste"
  ];

  function pack(frame) {
    return {...frame,units:frame.units.map(unit=>{
      const values=[unit.id,0,0];
      let low=0,high=0;
      for (let index=0;index<fields.length;index++) {
        const value=unit[fields[index]];
        if (value===undefined) continue;
        if (index<30) low|=1<<index;
        else high|=1<<(index-30);
        values.push(value);
      }
      values[1]=low;
      values[2]=high;
      return values;
    })};
  }

  function unpack(frame) {
    return {...frame,units:frame.units.map(values=>{
      const unit={id:values[0]};
      let offset=3;
      for (let index=0;index<fields.length;index++) {
        if (index<30 ? values[1] & (1<<index) : values[2] & (1<<(index-30))) {
          unit[fields[index]]=values[offset++];
        }
      }
      return unit;
    })};
  }

  return {pack,unpack};
})();

if (typeof module!=="undefined") module.exports=DuelFrameV1;
