import type { Role } from './types'
import { fold } from './text'

type Label = Role | 'text' | 'other'

/** What columns are called in exports around the world. */
const NAMES: Record<Label, string> = {
  date: `date|transaction date|posting date|posted date|posted|booking date|entry date|trans date|txn date|gl date|document date|invoice date|payment date
    |datum|buchungstag|buchungsdatum|buchung|belegdatum|umsatzdatum|date operation|date de l'operation|date comptable|date d'operation|fecha|fecha operacion|fecha contable
    |f. operacion|data|data contabile|data operazione|data movimento|data lancamento|data mov.|boekdatum|transactiedatum|boekingsdatum|tarih|islem tarihi|kayit tarihi
    |fis tarihi|evrak tarihi|belge tarihi|data operacji|data ksiegowania|bokforingsdag|bokforingsdatum|transaktionsdag|bokforingsdato|bogforingsdato|dato|kirjauspaiva
    |datum zauctovani|konyveles datuma|datum|data tranzactiei|дата|дата операции|дата проводки|дата операції|日付|取引日|日期|交易日期|记账日期|거래일|거래일자|날짜|일자
    |التاريخ|تاريخ|תאריך|วันที่|ngay|ngay giao dich|tanggal|tarikh`,
  valueDate: `value date|value|valuta|valutadatum|wertstellung|wertstellungstag|wert|date de valeur|date valeur|fecha valor|f. valor|data valuta|data valor|rentedatum
    |valor|valor tarihi|data waluty|valutadag|valor dato|valutadato|дата валютирования|起算日|起息日`,
  amount: `amount|transaction amount|net amount|net|amt|total amount|gross amount|gross|total|sum|value|betrag|umsatz|betrag in eur|umsatz in eur|montant|montant net|importe|monto|importo|valor
    |valor (r$)|bedrag|bedrag (eur)|tutar|islem tutari|net tutar|kwota|kwota operacji|belopp|belob|belop|maara|castka|osszeg|suma|сумма|сумма операции|сума|金額|取引金額|金额|交易金额|发生额|금액|거래금액
    |المبلغ|סכום|จำนวนเงิน|so tien|jumlah|nominal`,
  debit: `debit|debits|debit amount|debit amt|dr|dr amount|withdrawal|withdrawals|withdrawal amt.|paid out|money out|payments|payment|charges|spent|soll|belastung|ausgabe|debit (eur)|depenses|cargo|cargos|debe|retiros|salidas
    |addebiti|dare|uscite|debito|saida|saidas|af|debet|borc|borc tutari|cikan|cikis|winien|obciazenia|wn|uttag|ut|ud av konto|vaekk|debit umum|дебет|расход|списание|出金|お支払金額|借方|借方金额|支出|출금|출금액|찾으신금액|차변|مدين|חובה|chi|ghi no`,
  credit: `credit|credits|credit amount|credit amt|cr|cr amount|deposit|deposits|deposit amt.|paid in|money in|receipts|receipt|received|haben|gutschrift|einnahme|recettes|abono|abonos|haber|depositos|ingresos
    |accrediti|avere|entrate|credito|entrada|entradas|bij|alacak|alacak tutari|giren|giris|uznania|ma|insattning|in|inn pa konto|кредит|приход|зачисление|入金|お預り金額|貸方|贷方|贷方金额|收入|입금|입금액|맡기신금액|대변|دائن|זכות|thu|ghi co`,
  direction: `dr/cr|cr/dr|d/c|c/d|debit/credit|credit/debit|debit credit|dc|drcr|s/h|soll/haben|soll haben|sh|af bij|b/a|sens|segno|signo|natureza|direction|indicator|debet/credit|debet credit|borc/alacak|b/a|yon|type|transaction type|кд|借贷|借贷标志|收/支`,
  balance: `balance|bal|running balance|running bal|closing balance|ledger balance|available balance|account balance|saldo|kontostand|saldo nach buchung|solde|saldo contabile|saldo disponible|bakiye|islem sonrasi bakiye|stand
    |saldo na boeking|saldo po operacji|bokfort saldo|остаток|залишок|баланс|残高|差引残高|余额|账户余额|잔액|거래후잔액|الرصيد|יתרה|ยอดคงเหลือ|so du|baki`,
  currency: `currency|ccy|curr|currency code|cur|wahrung|waehrung|devise|moneda|divisa|valuta|moeda|munt|muntsoort|doviz|doviz cinsi|para birimi|pb|waluta|mena|penznem|валюта|通貨|币种|货币|통화|العملة|מטבע`,
  reference: `reference|ref|ref no|ref no.|ref.|reference no|reference no.|reference number|invoice|invoice no|invoice no.|invoice number|invoice #|inv no|document|document no|document no.|document number|doc no|doc no.|doc|doc.|voucher
    |voucher no|voucher no.|cheque|cheque no|cheque no.|cheque number|check|check no|check no.|check number|check #|num|no|no.|number|entry no|entry no.|journal|journal no|transaction id|transaction no|transaction number|txn id|payment id|payout id|order id|order no|id|bank reference|customer reference
    |chq./ref.no.|chq/ref number|instrument id|belegnummer|beleg|belegnr|belegnr.|rechnungsnummer|rechnungsnr|rechnungsnr.|referenz|kundenreferenz|mandatsreferenz|numero|n° piece|piece|num piece|numero de piece|facture|n° facture|referencia|documento|n° documento|num. documento|n. documento|factura|n° factura|riferimento|fattura
    |n. fattura|docto|docto.|referencia bancaria|kenmerk|betalingskenmerk|factuurnummer|factuur|referans|referans no|fis no|belge no|evrak no|dekont no|fatura no|islem no|makbuz no|cek no|numer|numer dokumentu|nr dokumentu|nr ref|nr referencyjny|faktura|fakturanummer|verifikat|verifikationsnummer|ver.nr|bilag|bilagsnr|bilagsnummer
    |viite|viitenumero|номер|номер документа|№|№ документа|参照番号|伝票番号|番号|凭证号|凭证字号|流水号|交易流水号|单据号|전표번호|거래번호|رقم المرجع|אסמכתא|so chung tu|no bukti|no ref`,
  text: `description|transaction description|details|transaction details|detail|narrative|narration|memo|particulars|payee|payer|name|counterparty|counterparty name|customer|customer name|vendor|vendor name|supplier|supplier name|merchant|text|remarks|comment|note|notes|transaction|transaction remarks
    |verwendungszweck|buchungstext|beschreibung|bezeichnung|auftraggeber/empfanger|beguenstigter/zahlungspflichtiger|begunstigter/zahlungspflichtiger|empfanger|name zahlungsbeteiligter|zahlungsempfanger*in|zahlungspflichtige*r|libelle|libelle operation|intitule|tiers|concepto|descripcion|detalle|observaciones|beneficiario|descrizione|causale
    |descrizione operazione|ragione sociale|descricao|historico|lancamento|omschrijving|omschrijving-1|mededelingen|naam|naam tegenpartij|naam / omschrijving|aciklama|islem aciklamasi|unvan|cari|cari adi|cari unvan|musteri|firma|opis|opis operacji|tytul|tytulem|kontrahent|nazwa kontrahenta|beskrivning|beskrivelse|text|tekst|forklaring|mottagare
    |selite|saaja/maksaja|viesti|popis|kozlemeny|leiras|descriere|назначение платежа|назначение|описание|контрагент|содержание|призначення платежу|摘要|お取引内容|取引内容|内容|交易说明|对方户名|对方名称|备注|적요|내용|거래내용|기재내용|البيان|الوصف|תיאור|פרטים|รายการ|dien giai|noi dung|keterangan|uraian|butiran`,
  other: `account|account no|account number|account code|account name|gl account|iban|bic|konto|kontonummer|compte|cuenta|conto|conta|rekening|tegenrekening|hesap|hesap no|hesap kodu|sort code|branch|category|cost center|cost centre|department|tax|vat|tax amount|vat amount|kdv|mwst|ust|fee|fees|rate|exchange rate|kur
    |quantity|qty|unit price|price|status|time|saat|uhrzeit|period|year|month|user|created by|page|line|line no|sort`,
}

const LOOKUP = Object.entries(NAMES).map(([label, names]) => [label as Label, new Set(names.split('|').map((n) => fold(n.replace(/\s+/g, ' ').trim())))] as const)

/** How well a heading names each kind of column: 3 for a known heading, 1 to 2 when it only contains one. */
export function labelScores(heading: string): Partial<Record<Label, number>> {
  const h = fold(heading).replace(/\s+/g, ' ').trim()
  const scores: Partial<Record<Label, number>> = {}
  if (!h || h.length > 200) return scores
  // "Amount (EUR)", "Debit EUR", "Saldo in EUR"
  const bare = h.replace(/\s*[([].*?[)\]]\s*/g, ' ').replace(/\s+(in\s+)?(eur|usd|gbp|try|tl|chf|pln|sek|nok|dkk|inr|brl|cny|jpy|aud|cad|local currency|lcy|fcy)$/, '').trim()
  const parts = bare.split(/[\s/_.:-]+/).filter((w) => w.length > 2)
  for (const [label, names] of LOOKUP) {
    if (names.has(h) || names.has(bare)) scores[label] = 3
    else {
      let best = 0
      parts.forEach((w, i) => {
        if (names.has(w)) best = Math.max(best, i === parts.length - 1 ? 2 : 1)
      })
      if (best) scores[label] = best
    }
  }
  return scores
}

const CREDIT = /^(c|cr|cr\.|credit|h|haben|crdt|\+|in|bij|a|alacak|avere|haber|abono|credito|ma|kredit|кредит|к|贷|貸|收入|收|대변|입금|incoming|deposit|money in|entrada|e)$/
const DEBIT = /^(d|dr|dr\.|debit|s|soll|dbit|-|out|af|b|borc|dare|debe|cargo|debito|wn|debet|дебет|д|借|支出|支|차변|출금|outgoing|withdrawal|money out|saida)$/

/** 1 for a credit marker, -1 for a debit marker, 0 for anything else. */
export function direction(value: string): number {
  const v = fold(value).trim()
  return CREDIT.test(v) ? 1 : DEBIT.test(v) ? -1 : 0
}

const TOTAL_WORDS = /^\W*(grand |sub ?|page |running )?(total|totals|sum|summe|gesamt|gesamtsumme|zwischensumme|totaal|totale|totali|sous-total|total general|suma|razem|summa|i alt|yhteensa|toplam|genel toplam|ara toplam|yekun|итого|всего|усього|разом|合計|合计|总计|小计|합계|총계|المجموع|الإجمالي|סהכ|סה"כ|รวม|tong cong|jumlah)/u.source
/** A row that adds up the rows above it, such as "Total December". */
export const TOTAL = new RegExp(`${TOTAL_WORDS}(?!\\p{L}).{0,30}$`, 'u')
/** The same without anything after it, for files where no missing date gives the row away. */
export const TOTAL_ALONE = new RegExp(`${TOTAL_WORDS}\\W*$`, 'u')
export const OPENING = /(opening|beginning|starting|previous|initial) balance|balance (brought|b\/?f|forward)|brought forward|\bb\/f\b|anfangssaldo|anfangsbestand|alter kontostand|saldovortrag|solde (initial|precedent|anterieur|debut)|report a nouveau|saldo (inicial|anterior|iniziale|precedente|poczatkowe|poczatkowy|awal)|beginsaldo|ingaende (saldo|balans)|acilis (bakiyesi|fisi|bakiye)|devreden|devir bakiye|onceki bakiye|входящий остаток|начальный остаток|前回残高|繰越|期初余额|上期结余|전월이월|이월잔액/u
export const CLOSING = /(closing|ending|final) balance|carried forward|\bc\/f\b|endsaldo|schlusssaldo|endbestand|neuer kontostand|solde (final|fin)|saldo (final|finale|koncowe|koncowy|akhir)|eindsaldo|utgaende (saldo|balans)|kapanis bakiye|donem sonu bakiye|исходящий остаток|конечный остаток|期末余额|本期结余|차월이월/u
