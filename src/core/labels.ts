import { currencyOf } from './decimal'
import type { Role } from './types'
import { fold } from './text'

export type Label = Role | 'text' | 'other'

/** What columns are called in exports around the world. */
const NAMES: Record<Label, string> = {
  date: `date|transaction date|posting date|posted date|posted|date posted|completed date|date completed|settlement date|settled date|booking date|entry date|trans date|txn date|tran date|gl date|document date|doc date|invoice date|payment date|created|created at|date created|date/time|date time|datetime|timestamp
    |datum|buchungstag|buchungsdatum|buchung|belegdatum|umsatzdatum|transaktionsdatum|date operation|date de l'operation|date comptable|date d'operation|fecha|fecha operacion|fecha de operacion|fecha contable
    |f. operacion|f. contable|data|data contabile|data operazione|data movimento|data registrazione|data lancamento|data mov.|boekdatum|transactiedatum|boekingsdatum|tarih|islem tarihi|kayit tarihi
    |fis tarihi|evrak tarihi|belge tarihi|data operacji|data ksiegowania|data transakcji|bokforingsdag|bokforingsdatum|transaktionsdag|bokforingsdato|bogforingsdato|dato|kirjauspaiva|paivamaara
    |datum zauctovani|datum provedeni|datum transakce|datum knjizenja|konyveles datuma|data tranzactiei|ημερομηνια|дата|дата операции|дата проводки|дата операції|日付|取引日|お取引日|取引日時|年月日|ご利用日|日期|交易日期|交易时间|记账日期|入账日期|거래일|거래일자|거래일시|날짜|일자
    |التاريخ|تاريخ|תאריך|วันที่|ngay|ngay giao dich|tanggal|tarikh|datum zauctovania|datum uctovania|datum realizacie|datum izvrsenja|datum knjiženja|kuupaev|datums|dagsetning|交易日|帳務日期|記帳日|記帳日期|入帳日期|消費日|이용일자|이용일|승인일자|승인일시|تاریخ|თარიღი|tarix|огноо|гүйлгээний огноо|completion time`,
  valueDate: `value date|value|value dat|valuta|valutadatum|wertstellung|wertstellungstag|wert|date de valeur|date valeur|date val|fecha valor|f. valor|data valuta|data valor|rentedatum
    |valor|valor tarihi|data waluty|valutadag|valor dato|valutadato|datum valuty|datum valute|дата валютирования|起算日|起息日|datum splatnosti|vaxtadagur|вальор`,
  amount: `amount|transaction amount|net amount|net|amt|total amount|gross amount|gross|total|sum|value|invoice amount|invoice total|payment amount|amount due|betrag|umsatz|netto|brutto|gesamtbetrag|rechnungsbetrag|zahlbetrag|montant|montant net|montant ttc|total ttc
    |importe|importe total|monto|neto|bruto|importo|totale|valor|valor total|bedrag|totaal|totaalbedrag|tutar|islem tutari|net tutar|brut tutar|genel toplam|toplam|toplam tutar|fatura tutari|odeme tutari|kwota|kwota operacji|kwota transakcji|razem|do zaplaty
    |belopp|belob|belop|maara|summa|castka|suma|iznos|znesek|osszeg|ποσο|сумма|сумма операции|сума|金額|取引金額|請求金額|合計金額|金额|交易金额|发生额|支付金额|금액|거래금액|결제금액|합계금액
    |المبلغ|סכום|จำนวนเงิน|so tien|jumlah|nominal|交易金額|消費金額|이용금액|승인금액|매출금액|مبلغ|თანხა|məbləğ|upphæð|suma operace|objem|totale fattura`,
  debit: `debit|debits|debit amount|debit amt|dr|dr amount|withdrawal|withdrawals|withdrawal amt.|paid out|money out|amount out|outflow|outflows|out|payments|payment|charges|spent|soll|belastung|lastschrift|abgang|ausgang|ausgabe|ausgaben|depenses|sorties|retraits|cargo|cargos|debe|debitos|egresos|pagos|retiros|salidas
    |addebiti|dare|uscite|prelievi|debito|saida|saidas|saques|af|uitgaven|debet|borc|borc tutari|cikan|cikis|giden|odenen|cekilen|winien|obciazenia|obciazenie|wn|wydatki|wyplaty|uttag|ut|utgifter|ud av konto|vaekk|haevet|udgifter|otto|vydaj|vydaje|ma dati|ma dat|terheles|kiadas|isplata|isplate|duguje|breme|keluar|debit umum
    |χρεωση|дебет|дебит|расход|расходы|списание|видаток|дугује|出金|出金額|支払い金額|支払金額|お支払金額|お支払い金額|お引出し|引出金額|ご利用金額|借方|借方金額|借方金额|借方发生额|支出|支出金额|출금|출금액|출금금액|찾으신금액|지급금액|차변|مدين|سحب|חובה|ถอน|เดบิต|chi|ghi no|ut fra konto|ut av konto|ausgehend|提款|提款金額|提出|提取|支取|轉出|轉出金額|支出金額|برداشت|بدهکار|مبلغ برداشت|გასული თანხა|გასავალი|დებეტი|məxaric|дебит гүйлгээ|зарлага|withdrawn|withdraw|withdraw amount|retiro|deebet`,
  credit: `credit|credits|credit amount|credit amt|cr|cr amount|deposit|deposits|deposit amt.|paid in|money in|amount in|inflow|inflows|receipts|receipt|received|haben|gutschrift|gutschriften|zugang|eingang|einnahme|einnahmen|recettes|entrees|versements|abono|abonos|haber|creditos|depositos|ingresos
    |accrediti|avere|entrate|versamenti|credito|entrada|entradas|bij|ontvangen|inkomsten|alacak|alacak tutari|giren|giris|gelen|yatan|yatirilan|uznania|uznanie|ma|wplywy|wplaty|insattning|in|inn|inkomster|inn pa konto|indsat|indtaegter|pano|prijem|prijmy|dal|jovairas|bevetel|uplata|uplate|potrazuje|dobro|masuk|kredit
    |πιστωση|кредит|приход|доходы|поступление|зачисление|надходження|потражује|入金|入金額|預かり金額|預り金額|お預り金額|お預かり金額|お預入れ|預入金額|貸方|貸方金額|贷方|贷方金额|贷方发生额|收入|收入金额|存入|입금|입금액|입금금액|맡기신금액|대변|دائن|إيداع|זכות|ฝาก|เครดิต|thu|ghi co|eingehend|存款|存款金額|存入金額|轉入|轉入金額|收入金額|واریز|بستانکار|مبلغ واریز|შემოსული თანხა|შემოსავალი|კრედიტი|mədaxil|кредит гүйлгээ|орлого|deposited|deposito|kreedit`,
  direction: `dr/cr|cr/dr|d/c|c/d|debit/credit|credit/debit|debit credit|dc|drcr|s/h|soll/haben|soll haben|sh|soll/haben kennzeichen|soll haben kennzeichen|s/h kennzeichen|s/h kz|af bij|b/a|sens|segno|signo|natureza|direction|indicator|debet/credit|debet credit|borc/alacak|yon|type|transaction type|payment type|typ|umsatztyp|type operation|tipo|tipo movimiento|tipo movimento|tipo de transaccion
    |soort|mutatiesoort|rodzaj|rodzaj operacji|typ transakcji|islem turu|tur|тип|тип операции|кд|種別|区分|入払区分|借贷|借贷标志|收/支|类型|交易类型|구분|거래구분|tipo de operacion|vch type|voucher type|document type|event type|turu`,
  balance: `balance|bal|running balance|running bal|closing balance|ledger balance|available balance|account balance|balance after|saldo|saldos|kontostand|guthaben|saldo nach buchung|bal after|new balance|new bal|neuer saldo|nouveau solde|saldo nuevo|nuovo saldo|solde|saldo contabile|saldo disponible|saldo disponivel|bakiye|islem sonrasi bakiye|kalan bakiye|stand
    |saldo na boeking|saldo na mutatie|saldo na trn|saldo po operacji|saldo po transakcji|bokfort saldo|zustatek|zostatok|egyenleg|stanje|υπολοιπο|остаток|сальдо|залишок|баланс|残高|差引残高|差引き残高|残額|余额|账户余额|잔액|거래후잔액|거래 후 잔액|الرصيد|יתרה|ยอดคงเหลือ|so du|baki|餘額|帳戶餘額|帳面餘額|可用餘額|結餘|مانده|موجودی|ნაშთი|qalıq|үлдэгдэл|эцсийн үлдэгдэл|sold|sold contabil|staða|jääk|atlikums|likutis|салдо`,
  currency: `currency|ccy|curr|currency code|cur|crcy|lcurr|wahrung|waehrung|wkz|wkz umsatz|devise|moneda|divisa|valuta|moeda|munt|muntsoort|doviz|doviz cinsi|para birimi|pb|waluta|mena|penznem|валюта|通貨|币种|货币|통화|العملة|מטבע|幣別|貨幣|幣種|ვალუტა|valyuta|valuuta|mata uang|loại tiền|valiuta|gjaldmiðill`,
  fee: `fee|fees|transaction fee|total fees|processing fee|commission|commissions|gebuhr|gebuehr|gebuhren|gebuehren|entgelt|frais|comision|comisiones|commissione|commissioni|comissao|tarifa|tarifas|komisyon|masraf|islem ucreti|prowizja|oplata|avgift|gebyr|poplatek|jutalek|provizija|комиссия|комісія|手数料|手续费|服务费|수수료|手續費|teenustasu|charge|bank charge|bank charges|service charge|costo|provision`,
  status: `status|state|transaction status|payment status|booking status|durum|durumu|islem durumu|statut|etat|estado|stato|situacao|stan|stav|allapot|stare|статус|состояние|状態|ステータス|状态|交易状态|当前状态|상태|거래상태|الحالة|סטטוס|สถานะ|trang thai|zahlstatus|estatus|order status|invoice status|document status|交易狀態|狀態`,
  reference: `reference|ref|ref no|ref no.|ref.|reference no|reference no.|reference number|payment reference|transaction reference|invoice|invoice no|invoice no.|invoice number|invoice #|inv no|bill no|bill number|document|document no|document no.|document number|doc no|doc no.|doc|doc.|voucher|receipt no|receipt number
    |voucher no|voucher no.|cheque|cheque no|cheque no.|cheque number|check|check no|check no.|check number|check #|num|no|no.|number|entry no|entry no.|journal|journal no|transaction id|transaction no|transaction number|txn id|payment id|payout id|order|order id|order no|order number|serial|id|bank reference|customer reference|end to end id
    |chq./ref.no.|chq/ref number|instrument id|belegnummer|beleg|belegnr|belegnr.|belegfeld 1|rechnungsnummer|rechnungsnr|rechnungsnr.|referenz|kundenreferenz|numero|n° piece|piece|num piece|numero de piece|facture|n° facture|referencia|documento|n° documento|num. documento|n. documento|factura|n° factura|riferimento|fattura
    |n. fattura|docto|docto.|referencia bancaria|kenmerk|betalingskenmerk|transactiereferentie|factuurnummer|factuur|referans|referans no|referens|referanse|fis no|belge no|evrak no|dekont no|fatura no|islem no|makbuz no|cek no|numer|numer dokumentu|nr dokumentu|nr ref|nr referencyjny|faktura|fakturanummer|verifikat|verifikationsnummer|ver.nr|bilag|bilagsnr|bilagsnummer
    |viite|viitenumero|variabilni symbol|poziv na broj|номер|номер документа|№|№ документа|参照番号|伝票番号|番号|凭证号|凭证字号|流水号|交易流水号|单据号|订单号|交易订单号|전표번호|거래번호|رقم المرجع|אסמכתא|so chung tu|no bukti|no ref|vs|transaction reference no|交易单号|商户单号|ma giao dich|so tham chiếu|variabilny symbol|dcto|dcto.|nro. documento|nro documento|numero documento|comprobante|numero de operacion|receipt no.|instrument no|instrument no.|승인번호|交易序號|憑證號碼|傳票號碼|支票號碼|票據號碼|شماره سند|شماره پیگیری|شماره مرجع|rujukan|tilvísun|dokumendi number|dokumenta numurs|dok. nr.|sklic|референция|viitenumber`,
  text: `description|transaction description|details|transaction details|payment details|detail|narrative|narration|memo|memo/description|particulars|payee|payer|name|counterparty|counterparty name|beneficiary|sender|recipient|customer|customer name|vendor|vendor name|supplier|supplier name|merchant|text|label|remarks|comment|note|notes|message|transaction|transaction remarks
    |verwendungszweck|buchungstext|beschreibung|bezeichnung|auftraggeber/empfanger|beguenstigter/zahlungspflichtiger|begunstigter/zahlungspflichtiger|empfanger|name zahlungsbeteiligter|zahlungsempfanger*in|zahlungspflichtige*r|kunde|lieferant|libelle|libelle operation|intitule|tiers|client|fournisseur|concepto|descripcion|detalle|observaciones|beneficiario|beneficiario/ordenante|cliente|proveedor|descrizione|causale
    |descrizione operazione|ragione sociale|fornitore|descricao|historico|lancamento|omschrijving|omschrijving-1|omschrijving-2|mededelingen|naam|naam tegenpartij|naam / omschrijving|aciklama|islem aciklamasi|unvan|cari|cari adi|cari unvan|musteri|firma|opis|opis operacji|opis transakcji|tytul|tytul operacji|tytulem|nadawca|odbiorca|nadawca/odbiorca|kontrahent|nazwa kontrahenta|dane kontrahenta|beskrivning|beskrivelse|tekst|forklaring|namn|navn|rubrik|meddelande|melding|avsandare|mottagare|mottaker|afsender|modtager
    |selite|saaja|saaja/maksaja|viesti|popis|zprava|zprava pro prijemce|nazev protiuctu|poznamka|kozlemeny|leiras|partner|partner neve|ellenoldali nev|nev|descriere|detalii|opis placanja|svrha|περιγραφη|αιτιολογια|назначение платежа|назначение|описание|контрагент|плательщик|получатель|содержание|призначення платежу|摘要|摘要内容|お取引内容|取引内容|内容|取引先|支払先|利用店名|ご利用店名|メモ|交易说明|商品说明|交易对方|对方户名|对方名称|用途|附言|备注|적요|내용|거래내용|기재내용|보낸분|받는분|보낸분/받는분|송금메모|메모|거래처|가맹점명|البيان|الوصف|תיאור|פרטים|รายการ|รายละเอียด|dien giai|noi dung|keterangan|uraian|butiran|movimiento|informations complementaires|communication|communications|commentaire|motif|nom|nom contrepartie|contrepartie|counter party|partner name|other party|опис|опис операції|商品|交易备注|rincian|mo ta|noi dung giao dich|備註|附註|註記|交易說明|交易明細|交易摘要|交易詳情|شرح|توضیحات|بابت|დანიშნულება|აღწერა|təyinat|гүйлгээний утга|skýring|texti|selgitus|saaja/maksja|saaja/maksja nimi|sanemejs/maksatajs|informacija sanemejam|maksajuma merkis|gavejas|moketojas|paaiskinimai|mokejimo paskirtis|paskirtis|namen|namen placila|naziv prejemnika/placnika|platitelj|primatelj|platitelj/primatelj|primatelj/platitelj|основание|детали|nazov protistrany|sprava pre prijimatela|informacia pre prijemcu|popis transakcie|leyendas adicionales|glosa|detalle de la operacion|butir transaksi`,
  other: `account|account no|account number|account code|account name|gl account|iban|bic|konto|kontonummer|gegenkonto|compte|cuenta|conto|conta|rekening|tegenrekening|volgnr|hesap|hesap no|hesap kodu|numer konta|nr rachunku|sort code|branch|category|subcategory|category group|cost center|cost centre|department|tax|vat|gst|tax amount|vat amount|kdv|mwst|ust|tva|iva|btw|moms|mva
    |rate|exchange rate|kurs|kur|koers|mandatsreferenz|machtigingskenmerk|incassant id|creditor id|batch id|settlement id|glaubiger-id|glaeubiger id|quantity|qty|unit price|price|time|saat|uhrzeit|period|year|month|user|created by|page|line|line no|sort|email address|payment method|payment method name|口座番号|账号|账户|对方账号|계좌번호|address|email|e mail address|e mail adresse|adresse|adresse e mail|kategorie|categorie|categoria|kategoria|kategori|категория|категорія|spending category|bank code|kod banky|code banque|entry no|line amount|ردیف|ساعت|protiucet|cislo protiuctu|cislo uctu|saaja panga kood|saaja/maksja konto|kliendi konto|klienta konts|saskaitos nr.|канал|sucursal|oficina|agencia|usuario|分行|交易時間|對方帳號|帳號`,
}

/** "#Data operacji:", "posting_date" and "PostingDate" as plain words. */
const plainHeading = (s: string): string =>
  fold(s.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2'))
    .replace(/[_-]+/g, ' ')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N})\]]+$/gu, '')
    .replace(/\s+/g, ' ')

const LOOKUP = Object.entries(NAMES).map(([label, names]) => [label as Label, new Set(names.split('|').map(plainHeading))] as const)

const UNSPACED = /[\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]{2}/
const JOINED = LOOKUP.map(([label, names]) => [label, [...names].filter((n) => UNSPACED.test(n))] as const)
const MONEY = /^(euros?|euroa|dollars?|pounds?|tl|lcy|fcy|lc)$/

/** "Debit EUR", "Débit euros" and "Saldo in EUR" without the currency. */
function withoutCurrency(heading: string): string {
  const words = heading.replace(/\s*[([].*?[)\]]\s*/g, ' ').trim().split(' ')
  const all = words.length
  while (words.length > 1 && (MONEY.test(words[words.length - 1]) || currencyOf(words[words.length - 1]))) words.pop()
  if (words.length > 1 && words.length < all && /^(in|en|em|w|i|v)$/.test(words[words.length - 1])) words.pop()
  return words.join(' ').replace(/ (in )?(local|account|base) (currency|cur\.?)$/, '')
}

/** The currency that a heading names, as "Amount (EUR)", "Debit USD" and "Betrag €" do. Empty when it names none. */
export function currencyIn(heading: string): string {
  const inside = /[([（]([^)\]）]{1,12})[)\]）]/.exec(heading)?.[1].split(/[\s,/]+/) ?? []
  const outside = heading.split(/[\s([)\],:/]+/).filter((w) => /^(\p{Lu}{3}|\p{Sc})$/u.test(w))
  for (const w of [...inside, ...outside]) {
    const code = currencyOf(w)
    if (code) return code
  }
  return ''
}

/** How well a heading names each kind of column: 3 for a known heading, 1 to 2.5 when it only contains one. */
export function labelScores(heading: string): Partial<Record<Label, number>> {
  const h = plainHeading(heading)
  const scores: Partial<Record<Label, number>> = {}
  if (!h || h.length > 200) return scores
  const bare = withoutCurrency(h)
  // "Description1" beside "Description2"
  const single = bare.replace(/[ -]?\d$/, '')
  // "Amount (Debit)" beside "Amount (Credit)"
  const inside = /[([](.*?)[)\]]/.exec(h)?.[1] ?? ''
  const words = bare.split(/[\s/.:]+/).filter(Boolean)
  // The end of a heading says what it is: a "payee account number" is a number of an account, not a payee.
  const ends = words.slice(1, -1).map((_, i) => words.slice(i + 1).join(' '))
  for (const [i, [label, names]] of LOOKUP.entries()) {
    let best = names.has(h) || names.has(bare) || names.has(single) ? 3 : names.has(inside) || ends.some((e) => names.has(e)) ? 2.5 : 0
    if (!best) words.forEach((w, k) => {
      if (w.length > 2 && names.has(w)) best = Math.max(best, k === words.length - 1 ? 2 : 1)
    })
    if (!best && UNSPACED.test(bare)) for (const n of JOINED[i][1]) if (bare.includes(n)) best = Math.max(best, bare.endsWith(n) ? 2 : 1)
    if (best) scores[label] = best
  }
  return scores
}

const contains = (spaced: string, joined: string) => new RegExp(`(?:^|[^\\p{L}])(?:${spaced})(?:$|[^\\p{L}])|${joined}`, 'u')
const TAX = contains('vat|tax|taxes|gst|hst|pst|qst|igst|cgst|sgst|kdv|mwst|ust|mehrwertsteuer|umsatzsteuer|steuer|steuerbetrag|tva|iva|igv|itbis|icms|btw|moms|mva|alv|dph|pdv|ddv|afa|φπα|ндс|пдв|ддс|ppn|sst|ضريبة', '消費税|税額|税额|부가세|부가가치세|세액')
const WITHOUT = contains('net|netto|neto|nett|ht|hors|excl|excluding|exclusive|before|base|imponibile|imponible|taxable|matrah|haric|liquido|без', '税抜|不含税|税前|공급가액')
const WITH = contains('gross|brutto|bruto|brut|lordo|ttc|incl|including|inclusive|after|dahil', '税込|含税')
const WHOLE = contains('total|totale|totaal|gesamt|gesamtbetrag|rechnungsbetrag|toplam|razem|suma|итого|всего', '合計|合计|합계')

export const isTax = (heading: string): boolean => {
  const h = plainHeading(heading)
  return TAX.test(h) && !WITHOUT.test(h) && !WITH.test(h)
}
/** Whether a heading speaks of an amount before or after something was added to it. */
export function leaning(heading: string): 'net' | 'gross' | null {
  const h = plainHeading(heading)
  return WITHOUT.test(h) ? 'net' : WITH.test(h) || WHOLE.test(h) ? 'gross' : null
}

export const isInternal = (heading: string): boolean => /^(id|no|num|number|serial|entry no|journal.*|voucher.*|fis no|islem no|dekont no|trans(action)? (id|no|number)|txn id|verifikat.*|ver.nr|bilag.*|numero de transaction)\.?$/.test(plainHeading(heading))

const IN = /^(cr\.?|crdt|credit|haben|\+|in|bij|alacak|avere|haber|abono|credito|ma|kredit|кредит|кт|приход|贷|貸|收入|收|转入|대변|입금|預かり|入金|incoming|inflow|deposit|money in|entrada|entrata|entree|eingang|gutschrift|uznanie|gelen|giris)$/
const OUT = /^(dr\.?|db|dbit|debit|soll|-|out|af|borc|dare|debe|cargo|debito|wn|debet|дебет|дт|расход|借|支出|支|转出|차변|출금|支払い|出金|outgoing|outflow|withdrawal|money out|saida|salida|uscita|sortie|ausgang|lastschrift|obciazenie|giden|cikis)$/
/** Letters for money in and out. The first two pairs speak for themselves, the others need a heading: beside B, A is money in, and beside E it is money out. */
const LETTERS = ['cd', 'hs', 'ab', 'ad', 'ea', 'es', 'eu', 'io', 'uo', 'jt', 'gc', 'kd', 'pd', 'кд', 'пр']

/**
 * Learns what the marks in a column say from all its values and its heading.
 * The result gives 1 for money in, -1 for money out and 0 for anything else.
 */
export function sidesIn(values: Iterable<string>, heading: string): (value: string) => number {
  const tidy = (s: string) => fold(s).trim()
  const letters = new Set([...values].map(tidy).filter((v) => /^\p{L}$/u.test(v)))
  const h = plainHeading(heading)
  const initials = /^\p{L}{2}$/u.test(h) ? [...h] : h.split(/[^\p{L}]+/u).map((w) => w[0])
  const named = ([a, b]: string) => initials.includes(a) && initials.includes(b)
  const pair = LETTERS.find((p, i) => (letters.size > 1 ? letters.has(p[0]) && letters.has(p[1]) && (i < 2 || named(p)) : (letters.has(p[0]) || letters.has(p[1])) && named(p)))
  return (value) => {
    const v = tidy(value)
    return IN.test(v) || (v && v === pair?.[0]) ? 1 : OUT.test(v) || (v && v === pair?.[1]) ? -1 : 0
  }
}

const DONE = /^(completed?|paid|partially paid|unpaid|open|closed|sent|viewed|overdue|outstanding|issued|authori[sz]ed|booked|posted|settled|cleared|reconciled|uncleared|success|succeeded|successful|approved|processed|executed|refunded|partially refunded|gebucht|ausgefuhrt|abgeschlossen|bezahlt|offen|uberfallig|versendet|udfort|utfort|execute|effectue|paye|comptabilise|completad[ao]|pagad[ao]|contabilizad[ao]|eseguit[ao]|contabilizzat[ao]|pag[ao]|concluid[ao]|voltooid|verwerkt|betaald|tamamlandi|onaylandi|odendi|basarili|gerceklesti|zaksiegowan[aoey]|zrealizowan[aoey]|bokford|genomford|исполнен[ао]?|проведен[ао]?|выполнен[ао]?|交易成功|支付成功|已完成|已存入零钱|已转账|已收钱|对方已收钱|成功|完了|処理済み?|완료|정상)$/
const NEVER = /^(declined|failed|reverted|cancell?ed|void|voided|rejected|denied|expired|deleted|storniert|abgelehnt|fehlgeschlagen|abgebrochen|annulliert|annulee?|refusee?|echouee?|rejetee?|rechazad[ao]|cancelad[ao]|anulad[ao]|fallid[ao]|rifiutat[ao]|annullat[ao]|fallit[ao]|recusad[ao]|geweigerd|geannuleerd|mislukt|iptal|iptal edildi|reddedildi|basarisiz|odrzucon[aey]|anulowan[aey]|avvisad|misslyckad|отклонен[ао]?|отменен[ао]?|交易关闭|已关闭|支付失败|失败|已撤销|已取消|取消|取消済み?|失敗|취소|실패|거절)$/
const PENDING = /^(pending|processing|draft|entwurf|brouillon|borrador|bozza|rascunho|concept|taslak|in progress|on hold|held|unbooked|vorgemerkt|en attente|en cours|pendiente|in sospeso|in attesa|pendente|in behandeling|beklemede|bekliyor|isleniyor|oczekujac[ae]|reserverad|в обработке|ожидает|等待付款|处理中|処理中|未処理|보류|대기|처리중)$/

/** What a word in a status column says: the money moved, never moved, or has yet to move. Null when it is no such word. */
export function outcome(value: string): 'done' | 'never' | 'pending' | null {
  const v = fold(value).replace(/_/g, ' ').trim()
  return DONE.test(v) ? 'done' : NEVER.test(v) ? 'never' : PENDING.test(v) ? 'pending' : null
}

/** A pattern for text that has been folded, although its own words are written the usual way. */
const folded = (source: string): RegExp => new RegExp(source.replace(/[^\x00-\x7f]+/g, fold), 'u')

const TOTAL_WORDS = String.raw`^\W*(grand |sub ?|page |running )?(total|totals|sum|summe|gesamt|gesamtsumme|zwischensumme|totaal|totale|totali|sous-total|total general|suma|razem|summa|i alt|yhteensa|toplam|genel toplam|ara toplam|yekun|kopa|is viso|kokku|ukupno|skupaj|spolu|celkem|osszesen|итого|всего|усього|разом|общо|укупно|συνολο|合計|合计|总计|總計|小计|小計|합계|총계|المجموع|الإجمالي|جمع|סהכ|סה"כ|รวม|tong cong|jumlah)`
/** A row that adds up the rows above it, such as "Total December". */
export const TOTAL = folded(String.raw`${TOTAL_WORDS}(?!\p{L}).{0,30}$`)
/** The same without anything after it, for files where no missing date gives the row away. */
export const TOTAL_ALONE = folded(String.raw`${TOTAL_WORDS}\W*$`)
/** Some statements close with what went in and out in all, and give that row a date like any other. */
export const TURNOVER = folded(String.raw`^\W*(turnover|umsatzsumme|obroty|obraty|apgrozijums|apyvarta|kaive|обороты?|обороти?)( (за период|за період))?\W*$`)
export const OPENING = folded(String.raw`(opening|beginning|starting|previous|initial) bal(ance)?\b|\bbal b\/?f\b|balance (brought|b\/?f|forward)|brought forward|\bb\/f\b|anfangssaldo|anfangsbestand|alter (kontostand|saldo)|saldovortrag|ancien solde|solde (initial|precedent|anterieur|debut)|report a nouveau|saldo (inicial|anterior|iniziale|precedente|poczatkowe|poczatkowy|awal)|sold (initial|precedent)|beginsaldo|vorig saldo|(ingaende|inngaende) (saldo|balans)|startsaldo|primo ?saldo|alkusaldo|algsaldo|sakuma atlikums|atlikums perioda sakuma|(likutis|pradzios) .{0,15}pradzi|pradinis likutis|acilis (bakiyesi|fisi|bakiye)|devreden|devir bakiye|onceki bakiye|pocatecni zustatek|pociatocny zostatok|nyito egyenleg|(pocetno|zacetno|prethodno|staro) stanje|so du dau|baki awal|(сальдо|остаток|залишок) на (начало|початок)|(входящий|начальный) остаток|вхідний залишок|начално салдо|почетно стање|(αρχικο|προηγουμενο) υπολοιπο|υπολοιπο εναρξης|εκ μεταφορας|前回残高|前月繰越|繰越|期初余额|期初餘額|上期结余|上期結餘|承前|전월이월|이월잔액|الرصيد الافتتاحي|رصيد (سابق|مرحل)|مانده (از قبل|اول)|יתרת פתיחה|יתרה קודמת|ยอดยกมา`)
export const CLOSING = folded(String.raw`(closing|ending|final) bal(ance)?\b|\bbal c\/?f\b|carried forward|\bc\/f\b|endsaldo|schlusssaldo|endbestand|neuer (kontostand|saldo)|nouveau solde|solde (final|fin)|saldo (final|finale|koncowe|koncowy|akhir)|sold final|eindsaldo|nieuw saldo|utgaende (saldo|balans)|slutsaldo|ultimo ?saldo|loppusaldo|loppsaldo|beigu atlikums|atlikums perioda beigas|likutis .{0,15}pabaig|galutinis likutis|kapanis bakiye|donem sonu bakiye|konecny (zustatek|zostatok)|zaro egyenleg|(zavrsno|koncno|novo) stanje|so du cuoi|baki akhir|(сальдо|остаток|залишок) на (конец|кінець)|(исходящий|конечный) остаток|вихідний залишок|крайно салдо|крајње стање|(τελικο|νεο) υπολοιπο|σε μεταφορα|期末余额|期末餘額|本期结余|本期結餘|차월이월|الرصيد (الختامي|النهائي)|יתרת סגירה|ยอดยกไป`)
/** A balance that a statement repeats after every day. */
export const DAILY = folded(String.raw`(daily|end of day)( ending| closing)? balance|saldo (do|del) dia|tagessaldo|dagsaldo|solde (du jour|journalier)|gun sonu bakiye`)
