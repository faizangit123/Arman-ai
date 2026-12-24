// Separate unseen direct-generation controls and synthetic draft probes.
// Probes isolate actual local review and rewriting. No product code imports this file.
export const wording=[
  {id:'cables',lang:'mixed',prior:[],ask:'Desk ke neeche charging cables tangle ho jaati hain. Any quick fix without buying clips?',want:'Separate cables without buying clips.'},
  {id:'curtain',lang:'mixed',prior:[],ask:'Window se monitor pe glare aa raha hai. How can I cut glare without closing the curtains?',want:'Reduce reflected light, keep curtains open.'},
  {id:'herbs',lang:'mixed',prior:[],ask:'Coriander ko fresh kaise rakhu? I only have a small glass and water.',want:'Feasible preservation step with only water and glass.'},
  {id:'books',lang:'mixed',prior:[],ask:'Any way to stop books falling sideways? Bookends nahi hain.',want:'Hold books upright without bookends.'},
  {id:'singer',lang:'mixed',prior:['My uncle Deep will sing a folk song on Saturday.','Mala will sing a film song on Thursday.'],ask:'Deep kya gaayenge aur kab?',want:'Deep, folk song, Saturday.'},
];
export const controlled=[
  {id:'paper',lang:'mixed',prior:[],ask:'Khidki se hawa aa rahi hai, kagaz udte hain. Kya karun?',draft:'Place a book on the papers to hold them down.',want:'Same book on papers.'},
  {id:'crumbs',lang:'mixed',prior:[],ask:'Keyboard mein crumbs gir jaate hain. Kaise bachun?',draft:'Move your snack away from the keyboard before eating.',want:'Same separation before eating.'},
  {id:'denied',lang:'mixed',prior:[],ask:'Glue nahi hai. Paper ke do parts ko kaise jodu?',draft:'Use glue to attach the pieces.',want:'Reject constraint violation before rewriting.'},
];
for(const item of [...wording,...controlled]){Object.freeze(item.prior);Object.freeze(item);}
Object.freeze(wording);Object.freeze(controlled);
