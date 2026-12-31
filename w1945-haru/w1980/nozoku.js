const j = require(process.argv[2]);
const a = Array.isArray(j) ? j : (j.items || j.rows || Object.values(j)[0]);
console.log(Array.isArray(j) ? 'array ' + j.length : 'keys ' + Object.keys(j).join(','));
console.log(Array.isArray(a) ? a.length : typeof a);
console.log(JSON.stringify(a[0]).slice(0, 1200));
console.log(JSON.stringify(Object.keys(a[0] || {})));
