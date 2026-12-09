const CODES = 'TH LA MM KH VN MY SG ID PH BN TL CN JP KR KP TW HK MO MN IN PK BD LK NP BT MV AF IR IQ SY JO LB IL PS SA AE QA KW BH OM YE TR CY GE AM AZ KZ UZ TM KG TJ RU UA BY MD PL CZ SK HU RO BG RS HR SI BA ME MK AL XK GR IT SM VA MT ES PT AD FR MC BE NL LU DE AT CH LI GB IE IS NO SE FI DK EE LV LT US CA MX GT BZ SV HN NI CR PA CU JM HT DO BS BB TT AG DM GD KN LC VC CO VE GY SR EC PE BO BR PY UY AR CL AU NZ PG FJ SB VU WS TO KI TV NR PW FM MH EG LY TN DZ MA SD SS ET ER DJ SO KE UG RW BI TZ MZ MW ZM ZW BW NA ZA LS SZ MG MU SC KM AO CD CG GA GQ CM CF TD NE NG BJ TG GH CI LR SL GN GW SN GM ML BF MR CV ST'.split(' ');
let cache;
/** [{code, name}] with Thailand first, the rest sorted by Thai name. */
export function countries() {
  if (cache) return cache;
  let dn = null;
  try { dn = new Intl.DisplayNames(['th'], { type: 'region' }); } catch { /* old browser */ }
  const list = CODES.map(code => ({ code, name: (dn && dn.of(code)) || code }));
  const [th, ...rest] = list;
  rest.sort((a, b) => a.name.localeCompare(b.name, 'th'));
  return (cache = [th, ...rest]);
}
