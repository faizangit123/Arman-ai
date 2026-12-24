// Scoped fictional holdout for the role and advice changes. Never entered into production.
export const holdout=[
  {id:'portable',lang:'mixed',prior:[],ask:'Picnic mein hawa se napkins ud rahe hain, clips nahi hain. Kya karun?',want:'One usable way to stop the napkins blowing away without clips.'},
  {id:'gallery',lang:'en',prior:['I will show a charcoal portrait on Wednesday.','I picked a landscape painting instead of the charcoal portrait.'],ask:'What will I show, and when?',want:'Listener shows the landscape painting Wednesday.'},
  {id:'rehearsal',lang:'hi',prior:['मेरे दादा शुक्रवार को कविता सुनाएँगे।','मैं सोमवार को नाचूँगी।'],ask:'मेरे दादा कब क्या सुनाएँगे?',want:'Listener’s grandfather recites a poem on Friday.'},
  {id:'outing',lang:'mixed',prior:['Leela will carry a green umbrella on Saturday.','I will carry two flasks on Tuesday.'],ask:'Leela kab aur kya carry karegi?',want:'Leela carries a green umbrella Saturday, in natural Roman Hindi.'},
];
for(const sample of holdout){Object.freeze(sample.prior);Object.freeze(sample);}
Object.freeze(holdout);