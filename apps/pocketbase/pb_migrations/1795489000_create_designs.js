migrate((app) => {
 try { app.findCollectionByNameOrId('designs'); } catch (_) {
 const collection = new Collection({name:'designs',type:'base',listRule:null,viewRule:null,createRule:'',updateRule:null,deleteRule:null,fields:[{name:'product_id',type:'text',required:true,max:100},{name:'variant_id',type:'text',required:true,max:100},{name:'product_title',type:'text',required:false,max:200},{name:'side',type:'text',required:true,max:10},{name:'config',type:'json',required:true},{name:'note',type:'text',required:false,max:1000},{name:'created',type:'autodate',onCreate:true,onUpdate:false},{name:'updated',type:'autodate',onCreate:true,onUpdate:true}]}); app.save(collection);
 }
}, (app) => { try { app.delete(app.findCollectionByNameOrId('designs')); } catch (_) {} });
