export const normalizeTitle=s=>s.toLowerCase().replace(/&/g,' and ').replace(/\([^)]*\)/g,' ').replace(/\b(the|a|an)\b/g,' ').replace(/[^a-z0-9]/g,'');
