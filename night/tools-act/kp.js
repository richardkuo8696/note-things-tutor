const K=require('./kinds.js'),D=require('./kd.js'),N=require('./kn.js');
module.exports={shot:Object.values(JSON.parse(require('fs').readFileSync('/tmp/mt/shot.json')).frames[0].show),derplot:[K.plot,D.d2],geoder:[D.geo,D.d1],nest:N.n1,work:N.w,cmp:[K.compare,K.formula],tabplot:[K.table,K.plot2],steps:K.steps,card:[K.card,K.numrange]}
