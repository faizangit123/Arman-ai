// V6 Android palette. Accent text stays dark enough on both ivory and paper.
export const design={
  color:{background:'#FAF5EC',surface:'#FFFCF7',raised:'#FFFFFF',text:'#24211F',secondary:'#695D53',
    line:'#E7DCCD',accent:'#A43719',interaction:'#B9401E',tint:'#FAE5D7',brand:'#EE7145',
    success:'#24634C',warning:'#885012',error:'#A12B22',scrim:'#30292152'},
  type:{family:'ArmanJost',title:30,section:19,body:16,small:15,caption:13},
  space:{compact:8,control:12,card:16,page:20},
  radius:{control:24,panel:18,sheet:25},
  overlay:{elevation:10,shadowColor:'#6E4027',shadowOpacity:.18,shadowRadius:14,shadowOffset:{width:0,height:-3}},
  touch:48,
} as const;
