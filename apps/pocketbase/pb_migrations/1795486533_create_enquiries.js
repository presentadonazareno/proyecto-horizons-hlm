migrate((app) => {
 try { app.findCollectionByNameOrId('enquiries'); } catch (_) {
 const collection = new Collection({name:'enquiries',type:'base',listRule:null,viewRule:null,createRule:'',updateRule:null,deleteRule:null,fields:[{name:'name',type:'text',required:true,max:100},{name:'email',type:'email',required:true},{name:'subject',type:'select',required:true,maxSelect:1,values:['personalizacion','cantidad','consulta']},{name:'message',type:'text',required:true,min:5,max:3000},{name:'created',type:'autodate',onCreate:true,onUpdate:false},{name:'updated',type:'autodate',onCreate:true,onUpdate:true}]}); app.save(collection);
 }
}, (app) => { try { app.delete(app.findCollectionByNameOrId('enquiries')); } catch (_) {} });
