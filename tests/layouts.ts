const T = '\t'

/**
 * How files from around the world are laid out, written from memory with invented data.
 * Each has a name, what the program should make of it without any help, and the file itself.
 */
export const LAYOUTS: [name: string, reads: string, text: string, encoding?: 'latin1'][] = [
['United States, checking account',
  '5 rows, 1728.48, 2026-11-16 to 2026-11-30; date: Posting Date; amount: Amount; balance: Balance; reference: Check or Slip #; text: Details + Description', `Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #
DEBIT,11/30/2026,"ORIG CO NAME:CITY POWER ORIG ID:1234567890 DESC DATE:113026",-125.40,ACH_DEBIT,4521.33,,
CREDIT,11/27/2026,"REMOTE ONLINE DEPOSIT #1",1300.00,CHECK_DEPOSIT,4646.73,,
CHECK,11/24/2026,"CHECK 2041",-300.00,CHECK_PAID,3346.73,2041,
DEBIT,11/20/2026,"STATIONERY 0012 SPRINGFIELD",-46.12,DEBIT_CARD,3646.73,,
DSLIP,11/16/2026,"DEPOSIT ID NUMBER 88121",900.00,DEPOSIT,3692.85,,`],
['United States, card with categories',
  '4 rows, 393.94, 2026-11-14 to 2026-11-28; date: Transaction Date; amount: Amount; text: Description', `Transaction Date,Post Date,Description,Category,Type,Amount,Memo
11/28/2026,11/29/2026,ONLINE MARKET*2K4,Shopping,Sale,-23.11,
11/25/2026,11/26/2026,AIRLINE 0062341,Travel,Sale,-418.20,
11/20/2026,11/20/2026,Payment Thank You-Mobile,,Payment,900.00,
11/14/2026,11/16/2026,GROCERY #552,Groceries,Sale,-64.75,`],
['United States, summary above the table',
  '3 rows, 2099.50, 2026-11-02 to 2026-11-23; date: Date; amount: Amount; balance: Running Bal.; text: Description', `Description,,Summary Amt.
Beginning balance as of 11/01/2026,,"5,000.00"
Total credits,,"3,200.00"
Total debits,,"-1,100.50"
Ending balance as of 11/30/2026,,"7,099.50"

Date,Description,Amount,Running Bal.
11/01/2026,Beginning balance as of 11/01/2026,,"5,000.00"
11/02/2026,"ACME PAYROLL DES:DIR DEP","3,200.00","8,200.00"
11/09/2026,"RENT CHECK 118","-950.50","7,249.50"
11/23/2026,"CITY WATER BILL","-150.00","7,099.50"`],
['United States, without headings',
  '5 rows, 1392.66, 2026-11-13 to 2026-11-30; date: column 1; amount: column 2; text: column 5', `"11/30/2026","-52.10","*","","PURCHASE AUTHORIZED ON 11/29 FUEL"
"11/27/2026","1840.00","*","","EDEPOSIT IN BRANCH 11/27/26"
"11/21/2026","-310.00","*","1022","CHECK # 1022"
"11/18/2026","-9.99","*","","RECURRING PAYMENT STREAMING"
"11/13/2026","-75.25","*","","PURCHASE AUTHORIZED ON 11/12 WHOLESALE"`],
['United States, card with debit and credit',
  '4 rows, 200.38, 2026-11-08 to 2026-11-29; date: Transaction Date; debit: Debit; credit: Credit; text: Description', `Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit
2026-11-29,2026-11-30,4417,TAXI TRIP,Other Travel,18.42,
2026-11-22,2026-11-23,4417,HARDWARE 4412,Merchandise,220.17,
2026-11-15,2026-11-16,4417,MOBILE PYMT,Payment/Credit,,500.00
2026-11-08,2026-11-09,4417,RESTAURANT,Dining,61.03,`],
['payment provider with gross, fee and net',
  '4 rows, -923.31, 2026-11-02 to 2026-11-20; date: Date; currency: Currency; amount: Net; balance: Balance; status: Status; reference: Transaction ID; text: Name + Type', `"Date","Time","TimeZone","Name","Type","Status","Currency","Gross","Fee","Net","From Email Address","To Email Address","Transaction ID","Reference Txn ID","Balance"
"11/02/2026","08:12:44","PST","Client A","Express Checkout Payment","Completed","USD","120.00","-3.98","116.02","a@example.com","shop@example.com","5TY05013RG002845M","","1,116.02"
"11/05/2026","19:01:02","PST","Client B","Express Checkout Payment","Completed","USD","80.00","-2.82","77.18","l@example.com","shop@example.com","8MC585209K746392H","","1,193.20"
"11/13/2026","10:30:00","PST","Client A","Payment Refund","Completed","USD","-120.00","3.49","-116.51","shop@example.com","a@example.com","1JU08902781691411","5TY05013RG002845M","1,076.69"
"11/20/2026","23:59:59","PST","","General Withdrawal","Completed","USD","-1,000.00","0.00","-1,000.00","","","3GJ12345KK998877L","","76.69"`],
['card processor with fees',
  '4 rows, -1156.29, 2026-11-28 to 2026-11-30; date: Created (UTC); currency: Currency; amount: Net; reference: id; text: Description', `id,Type,Source,Amount,Fee,Net,Currency,Created (UTC),Available On (UTC),Description,Transfer
txn_1P0aA,charge,ch_1P0aA,49.00,1.72,47.28,eur,2026-11-28 14:23,2026-12-03 00:00,Subscription update,po_1Paa
txn_1P0aB,charge,ch_1P0aB,99.00,3.17,95.83,eur,2026-11-28 09:11,2026-12-03 00:00,Subscription creation,po_1Paa
txn_1P0aC,refund,re_1P0aC,-49.00,0.00,-49.00,eur,2026-11-29 11:05,2026-11-29 00:00,REFUND FOR CHARGE,po_1Paa
txn_1P0aD,payout,po_1Pzz,-1250.40,0.00,-1250.40,eur,2026-11-30 00:12,2026-12-01 00:00,PAYOUT TO BANK,`],
['multi-currency account with total fees',
  '4 rows, 435.10, 2026-11-13 to 2026-11-30; date: Date; currency: Currency; amount: Amount; balance: Running Balance; reference: Payment Reference; text: Description + Payer Name + Payee Name + Merchant', `"Transfer ID",Date,Amount,Currency,Description,"Payment Reference","Running Balance","Exchange From","Exchange To","Exchange Rate","Payer Name","Payee Name","Payee Account Number",Merchant,"Total fees"
TRANSFER-881234567,30-11-2026,-250.00,EUR,"Sent money to Novak s.r.o.","INV 2231",3120.55,,,,,"Novak s.r.o.",CZ65,,0.61
CARD-77123,28-11-2026,-14.90,EUR,"Card transaction of 14.90 EUR issued by Software Co",,3370.55,,,,,,,Software Co,0.00
TRANSFER-881200001,25-11-2026,1200.00,EUR,"Received money from ORION GMBH with reference RE-771","RE-771",3385.45,,,,"ORION GMBH",,,,0.00
BALANCE-5512,13-11-2026,-500.00,EUR,"Converted 500.00 EUR to 541.20 USD",,2185.45,EUR,USD,1.0824,,,,,1.93`],
['app bank with a fee beside the amount',
  '4 rows, 110.62, 2026-11-20 to 2026-11-29; date: Completed Date; currency: Currency; amount: Amount; fee: Fee; balance: Balance; status: State; text: Description', `Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance
CARD_PAYMENT,Current,2026-11-28 18:22:41,2026-11-29 10:02:11,Supermarkt,-23.40,0.00,EUR,COMPLETED,812.10
TOPUP,Current,2026-11-26 08:00:00,2026-11-26 08:00:05,Payment from Client A,300.00,0.00,EUR,COMPLETED,835.50
EXCHANGE,Current,2026-11-21 12:11:09,2026-11-21 12:11:09,Exchanged to USD,-100.00,1.00,EUR,COMPLETED,535.50
CARD_PAYMENT,Current,2026-11-19 20:45:00,2026-11-20 09:14:00,Airline,-64.98,0.00,EUR,COMPLETED,636.50`],
['United Kingdom, app bank with money out and in',
  '4 rows, 1726.45, 2026-11-14 to 2026-11-28; date: Date; currency: Currency; debit: Money Out; credit: Money In; reference: Transaction ID; text: Name + Notes and #tags + Description', `Transaction ID,Date,Time,Type,Name,Emoji,Category,Amount,Currency,Local amount,Local currency,Notes and #tags,Address,Receipt,Description,Category split,Money Out,Money In
tx_0000A1,28/11/2026,09:12:33,Card payment,Sandwich Bar,,Eating out,-4.35,GBP,-4.35,GBP,,"10 High St",,SANDWICH BAR LONDON,,-4.35,
tx_0000A2,27/11/2026,00:05:00,Faster payment,Northwind Ltd,,Income,1850.00,GBP,1850.00,GBP,SALARY,,,SALARY,,,1850.00
tx_0000A3,25/11/2026,13:40:10,Card payment,Hotel Lyon,,Holidays,-88.20,GBP,-104.00,EUR,,,,HOTEL LYON,,-88.20,
tx_0000A4,14/11/2026,18:00:01,Direct Debit,City Water,,Bills,-31.00,GBP,-31.00,GBP,,,,CITY WATER,,-31.00,`],
['United Kingdom, type and memo',
  '4 rows, 1414.40, 2026-11-02 to 2026-11-30; date: Date; amount: Amount; reference: Number; text: Memo', `Number,Date,Account,Amount,Subcategory,Memo
${T} ,30/11/2026,20-00-00 12345678,-12.50,PAYMENT,GROCER STORES 3321      ON 29 NOV          CPM
${T} ,27/11/2026,20-00-00 12345678,2100.00,DIRECTDEP,NORTHWIND LTD          SALARY             BGC
${T} ,16/11/2026,20-00-00 12345678,-640.00,STO,LANDLORD               RENT               STO
${T} ,02/11/2026,20-00-00 12345678,-33.10,DD,BROADBAND CO           99123              DDR`],
['United Kingdom, without headings',
  '4 rows, 1414.40, 2026-11-02 to 2026-11-30; date: column 1; amount: column 3; text: column 2', `30/11/2026,GROCER STORES 3321,-12.50
27/11/2026,NORTHWIND LTD SALARY,"2,100.00"
16/11/2026,LANDLORDRENT,-640.00
02/11/2026,BROADBAND CO,-33.10`],
['United Kingdom, debit and credit amount',
  '4 rows, 1414.40, 2026-11-02 to 2026-11-30; date: Transaction Date; debit: Debit Amount; credit: Credit Amount; balance: Balance; text: Transaction Description', `Transaction Date,Transaction Type,Sort Code,Account Number,Transaction Description,Debit Amount,Credit Amount,Balance
30/11/2026,DEB,'30-00-00,12345678,GROCER STORES 3321,12.50,,1902.30
27/11/2026,BGC,'30-00-00,12345678,NORTHWIND LTD,,2100.00,1914.80
16/11/2026,SO,'30-00-00,12345678,LANDLORDRENT,640.00,,-185.20
02/11/2026,DD,'30-00-00,12345678,BROADBAND CO,33.10,,454.80`],
['United Kingdom, value and balance',
  '4 rows, 1414.40, 2026-11-02 to 2026-11-30; date: Date; amount: Value; balance: Balance; text: Description', `Date, Type, Description, Value, Balance, Account Name, Account Number

30/11/2026,POS,"'1234 29NOV26 , GROCER STORES , LONDON GB",-12.50,1902.30,"'ORION LTD","'600000-12345678",
27/11/2026,BAC,"'NORTHWIND LTD , SALARY",2100.00,1914.80,"'ORION LTD","'600000-12345678",
16/11/2026,S/O,"'LANDLORD, RENT",-640.00,-185.20,"'ORION LTD","'600000-12345678",
02/11/2026,D/D,"'BROADBAND CO",-33.10,454.80,"'ORION LTD","'600000-12345678",`],
['Germany, savings bank',
  '4 rows, -196.81, 2026-11-02 to 2026-11-30; date: Buchungstag; valueDate: Valutadatum; currency: Waehrung; amount: Betrag; reference: Kundenreferenz (End-to-End); text: Buchungstext + Verwendungszweck + Beguenstigter/Zahlungspflichtiger', `"Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Glaeubiger ID";"Mandatsreferenz";"Kundenreferenz (End-to-End)";"Sammlerreferenz";"Lastschrift Ursprungsbetrag";"Auslagenersatz Ruecklastschrift";"Beguenstigter/Zahlungspflichtiger";"Kontonummer/IBAN";"BIC (SWIFT-Code)";"Betrag";"Waehrung";"Info"
"DE02100500000024290661";"30.11.26";"30.11.26";"FOLGELASTSCHRIFT";"Stromabschlag November Kd 88123";"DE98ZZZ09999999999";"M-1002";"RF-2291";"";"";"";"Stadtwerke Musterstadt";"DE12500105170648489890";"BANKDEFFXXX";"-84,00";"EUR";"Umsatz gebucht"
"DE02100500000024290661";"27.11.26";"27.11.26";"GUTSCHR. UEBERWEISUNG";"RE 2026-1181";"";"";"NOTPROVIDED";"";"";"";"Orion Software GmbH";"DE44500105175407324931";"BANKDEFFXXX";"1.785,00";"EUR";"Umsatz gebucht"
"DE02100500000024290661";"16.11.26";"16.11.26";"KARTENZAHLUNG";"2026-11-14T16:22 Debitk.1 2029-12";"";"";"66012345678";"";"";"";"SUPERMARKT SAGT DANKE";"DE77500105175407324931";"BANKDEDDXXX";"-47,81";"EUR";"Umsatz gebucht"
"DE02100500000024290661";"02.11.26";"01.11.26";"DAUERAUFTRAG";"Miete Nov";"";"";"";"";"";"";"Hafen Immobilien KG";"DE88500105175407324931";"BANKDEHHXXX";"-1.850,00";"EUR";"Umsatz gebucht"`, 'latin1'],
['Germany, balance above the table',
  '3 rows, 1446.72, 2026-11-13 to 2026-11-30; date: Buchungsdatum; valueDate: Wertstellung; amount: Betrag (€); status: Status; reference: Kundenreferenz; text: Zahlungspflichtige*r + Zahlungsempfänger*in + Verwendungszweck', `"Girokonto";"DE02120300000000202051"
""
"Kontostand vom 30.11.2026:";"2.310,55 €"
""
"Buchungsdatum";"Wertstellung";"Status";"Zahlungspflichtige*r";"Zahlungsempfänger*in";"Verwendungszweck";"Umsatztyp";"IBAN";"Betrag (€)";"Gläubiger-ID";"Mandatsreferenz";"Kundenreferenz"
"30.11.26";"30.11.26";"Gebucht";"ISSUER";"Supermarkt sagt Danke";"VISA Debitkartenumsatz";"Ausgang";"DE96120300009005290904";"-23,4";"";"";"486333"
"27.11.26";"27.11.26";"Gebucht";"Orion Software GmbH";"Muster GmbH";"Lohn 11/2026";"Eingang";"DE44500105175407324931";"2.450,12";"";"";""
"13.11.26";"13.11.26";"Gebucht";"Muster GmbH";"Hafen Immobilien KG";"Miete";"Ausgang";"DE88500105175407324931";"-980";"";"";""`],
['Netherlands, Af and Bij',
  '3 rows, 1072.85, 2026-11-16 to 2026-11-30; date: Datum; amount: Bedrag (EUR); balance: Saldo na mutatie; direction: Af Bij; text: Naam / Omschrijving + Mededelingen', `"Datum";"Naam / Omschrijving";"Rekening";"Tegenrekening";"Code";"Af Bij";"Bedrag (EUR)";"Mutatiesoort";"Mededelingen";"Saldo na mutatie";"Tag"
"20261130";"SUPERMARKT 1521";"NL20BANK0001234567";"";"BA";"Af";"32,15";"Betaalautomaat";"Pasvolgnr: 902 29-11-2026";"1204,33";""
"20261127";"Orion BV";"NL20BANK0001234567";"NL91BANK0417164300";"OV";"Bij";"1250,00";"Overschrijving";"Factuur 2026-118";"1236,48";""
"20261116";"Elektriciteit";"NL20BANK0001234567";"NL11BANK0101010101";"IC";"Af";"145,00";"Incasso";"Termijn nov";"-13,52";""`],
['Netherlands, a sign on every amount',
  '3 rows, 1072.85, 2026-11-16 to 2026-11-30; date: Datum; valueDate: Rentedatum; currency: Munt; amount: Bedrag; balance: Saldo na trn; reference: Transactiereferentie; text: Naam tegenpartij + Omschrijving-1', `"IBAN/BBAN","Munt","BIC","Volgnr","Datum","Rentedatum","Bedrag","Saldo na trn","Tegenrekening IBAN/BBAN","Naam tegenpartij","Naam uiteindelijke partij","Naam initiërende partij","BIC tegenpartij","Code","Batch ID","Transactiereferentie","Machtigingskenmerk","Incassant ID","Betalingskenmerk","Omschrijving-1","Omschrijving-2","Omschrijving-3","Reden retour","Oorspr bedrag","Oorspr munt","Koers"
"NL11BANK0101010101","EUR","BANKNL2U","000000000000003121","2026-11-16","2026-11-16","-145,00","+1055,00","NL20BANK0001234567","Elektriciteit","","","BANKNL2A","ei","","","M123","NL12ZZZ","","Termijn nov","","","","","",""
"NL11BANK0101010101","EUR","BANKNL2U","000000000000003122","2026-11-27","2026-11-27","+1250,00","+2305,00","NL91BANK0417164300","Orion BV","","","BANKNL2A","cb","","","","","","Factuur 2026-118","","","","","",""
"NL11BANK0101010101","EUR","BANKNL2U","000000000000003123","2026-11-30","2026-11-30","-32,15","+2272,85","","SUPERMARKT 1521","","","","bc","","","","","","Betaalautomaat 29-11-2026","","","","","",""`, 'latin1'],
['France, debit and credit in euros',
  '4 rows, 1414.40, 2026-11-02 to 2026-11-30; date: Date; debit: Débit euros; credit: Crédit euros; text: Libellé', `Téléchargement du 01/12/2026;
Compte Chèque n° 00012345678 ;
Solde au 30/11/2026 1 902,30 €

Date;Libellé;Débit euros;Crédit euros;
30/11/2026;"PAIEMENT CB 29/11 SUPERMARCHE";12,50;;
27/11/2026;"VIREMENT RECU ORION SAS FACTURE 1181";;2 100,00;
16/11/2026;"PRELEVEMENT ELECTRICITE";640,00;;
02/11/2026;"COTISATION MENSUELLE";33,10;;`, 'latin1'],
['France, the same balance in every row',
  '3 rows, 1447.50, 2026-11-16 to 2026-11-30; date: dateOp; valueDate: dateVal; amount: amount; text: label + supplierFound', `dateOp;dateVal;label;category;categoryParent;supplierFound;amount;comment;accountNum;accountLabel;accountbalance
2026-11-30;2026-11-30;"CARTE 29/11/26 SUPERMARCHE";"Alimentation";"Vie quotidienne";"supermarche";"-12,50";;00040123456;Compte courant;1902.30
2026-11-27;2026-11-27;"VIR SEPA ORION SAS";"Virements reçus";"Virements";"orion";"2 100,00";;00040123456;Compte courant;1902.30
2026-11-16;2026-11-16;"PRLV SEPA ELECTRICITE";"Energie";"Logement";"electricite";"-640,00";;00040123456;Compte courant;1902.30`],
['Italy',
  '3 rows, 1447.50, 2026-11-16 to 2026-11-30; date: Data Registrazione; valueDate: Data valuta; amount: Importo (EUR); text: Descrizione', `Data Registrazione;Data valuta;Descrizione;Importo (EUR);
30.11.2026;30.11.2026;PAGAMENTO POS SUPERMERCATO;-12,50;
27.11.2026;27.11.2026;BONIFICO A VOSTRO FAVORE ORION SRL FATT 1181;2.100,00;
16.11.2026;13.11.2026;ADDEBITO DIRETTO LUCE;-640,00;`],
['Spain, account holder above the table',
  '3 rows, 1447.50, 2026-11-16 to 2026-11-30; date: F. Contable; valueDate: F. Valor; currency: Divisa; amount: Importe; balance: Saldo; text: Concepto + Beneficiario/Ordenante + Observaciones', `Movimientos de la cuenta ES91 2100 0418 4502 0005 1332
Titular: EMPRESA EJEMPLO SL

F. Contable;F. Valor;Concepto;Beneficiario/Ordenante;Observaciones;Importe;Saldo;Divisa
30/11/2026;30/11/2026;PAGO CON TARJETA;SUPERMERCADO;;-12,50;1.902,30;EUR
27/11/2026;27/11/2026;TRANSFERENCIA RECIBIDA;ORION SL;FRA 1181;2.100,00;1.914,80;EUR
16/11/2026;16/11/2026;ADEUDO RECIBIDO;ELECTRICIDAD;;-640,00;-185,20;EUR`, 'latin1'],
['Brazil, point before the cents',
  '3 rows, 1133.35, 2026-11-16 to 2026-11-30; date: Data; amount: Valor; text: Descrição', `Data,Valor,Identificador,Descrição
30/11/2026,-45.90,656a1f3b-1111-4a3c-8a00-0a1b2c3d4e5f,Compra no débito - PADARIA CENTRAL
27/11/2026,1500.00,656a1f3b-2222-4a3c-8a00-0a1b2c3d4e5f,Transferência recebida pelo Pix - ORION LTDA
16/11/2026,-320.75,656a1f3b-3333-4a3c-8a00-0a1b2c3d4e5f,Pagamento de boleto efetuado - ENERGIA`],
['Brazil, a balance after every day',
  '3 rows, 1133.35, 2026-11-16 to 2026-11-30; date: Data; amount: Valor (R$); balance: Saldos (R$); text: Lançamento', `Data;Lançamento;Ag./Origem;Valor (R$);Saldos (R$)
01/11/2026;SALDO ANTERIOR;;;1.000,00
16/11/2026;PAG BOLETO ENERGIA;0412;-320,75;
16/11/2026;SALDO DO DIA;;;679,25
27/11/2026;PIX TRANSF ORION;0412;1.500,00;
27/11/2026;SALDO DO DIA;;;2.179,25
30/11/2026;COMPRA CARTAO PADARIA;0412;-45,90;
30/11/2026;SALDO DO DIA;;;2.133,35`],
['Poland, headings with a number sign',
  '3 rows, 2407.51, 2026-11-16 to 2026-11-29; date: #Data operacji; amount: #Kwota; balance: #Saldo po operacji; text: #Opis operacji + #Tytuł + #Nadawca/Odbiorca', `Bank S.A. Bankowość Detaliczna;
Skrytka Pocztowa 2108;
#Klient;
ORION SP Z O O;
#Za okres:;
01.11.2026;30.11.2026;
#Waluta;
PLN;
#Data operacji;#Data księgowania;#Opis operacji;#Tytuł;#Nadawca/Odbiorca;#Numer konta;#Kwota;#Saldo po operacji;
2026-11-16;2026-11-16;PRZELEW ZEWNĘTRZNY WYCHODZĄCY;"CZYNSZ LISTOPAD";"SPÓŁDZIELNIA";'11222233334444555566667777';-1 640,00;2 360,00;
2026-11-27;2026-11-27;PRZELEW ZEWNĘTRZNY PRZYCHODZĄCY;"FV 2026/311";"ORION SP Z O O";'99222233334444555566667777';4 100,00;6 460,00;
2026-11-29;2026-11-30;ZAKUP PRZY UŻYCIU KARTY;"SUPERMARKET 221";"";'';-52,49;6 407,51;
;;;;;;#Saldo końcowe;6 407,51 PLN;`],
['Sweden, sender and receiver',
  '3 rows, 17425.00, 2026-11-16 to 2026-11-30; date: Bokföringsdag; currency: Valuta; amount: Belopp; balance: Saldo; text: Rubrik', `Bokföringsdag;Belopp;Avsändare;Mottagare;Namn;Rubrik;Saldo;Valuta
2026/11/30;-125,00;9023 12 34567;;;Kortköp 261129 BUTIK;8210,55;SEK
2026/11/27;25000,00;;9023 12 34567;;Lön;8335,55;SEK
2026/11/16;-7450,00;9023 12 34567;5321-1234;;Hyra nov;-16664,45;SEK`],
['India, padded with spaces',
  '3 rows, 116150.00, 2026-11-16 to 2026-11-30; date: Date; valueDate: Value Dat; debit: Debit Amount; credit: Credit Amount; balance: Closing Balance; reference: Chq/Ref Number; text: Narration', `
  Date     ,Narration                                                                                                                ,Value Dat,Debit Amount       ,Credit Amount      ,Chq/Ref Number   ,Closing Balance
  16/11/26 ,UPI-LUNCH APP-LUNCH APP@BANK                                                                                                  ,16/11/26 ,       450.00      ,         0.00      ,0000612345678901 ,      24550.00  
  27/11/26 ,NEFT CR-BANK0000001-ORION PVT LTD                                                                                         ,27/11/26 ,         0.00      ,    125000.00      ,BANKN26123456789 ,     149550.00  
  30/11/26 ,ACH D- INSURANCE OF INDIA-812345                                                                                                ,30/11/26 ,      8400.00      ,         0.00      ,0000008123451234 ,     141150.00  `],
['India, numbers in lakhs',
  '3 rows, 116150.00, 2026-11-16 to 2026-11-30; date: Txn Date; valueDate: Value Date; debit: Debit; credit: Credit; balance: Balance; reference: Ref No./Cheque No.; text: Description', `Account Name${T}:${T}ORION PVT LTD
Account Number${T}:${T}_00000030012345678
Balance as on 1 Nov 2026${T}:${T}25,000.00

Txn Date${T}Value Date${T}Description${T}Ref No./Cheque No.${T}        Debit${T}Credit${T}Balance
16 Nov 2026${T}16 Nov 2026${T}   BY DEBIT CARD-OTHPG 612345 LUNCH APP${T}  ${T}450.00${T} ${T}24,550.00
27 Nov 2026${T}27 Nov 2026${T}   BY TRANSFER-NEFT*BANK0000001*ORION${T}TRANSFER FROM 3199${T} ${T}1,25,000.00${T}1,49,550.00
30 Nov 2026${T}30 Nov 2026${T}   DEBIT-ACHDr INSURANCE${T}  ${T}8,400.00${T} ${T}1,41,150.00
**This is a computer generated statement and does not require a signature`],
['Australia, without headings',
  '4 rows, 1381.00, 2026-11-02 to 2026-11-30; date: column 1; amount: column 2; balance: column 4; text: column 3', `30/11/2026,"-45.90","SUPERMARKET 1234 SYDNEY AU","+1234.56"
27/11/2026,"+2100.00","Direct Credit 301500 ORION PTY LTD","+1280.46"
16/11/2026,"-640.00","Transfer to xx1234 bank app Rent","-819.54"
02/11/2026,"-33.10","PHONE BILL","-179.54"`],
['New Zealand, particulars and code',
  '3 rows, 1414.10, 2026-11-16 to 2026-11-30; date: Date; amount: Amount; reference: Reference; text: Details + Particulars', `Type,Details,Particulars,Code,Reference,Amount,Date,ForeignCurrencyAmount,ConversionCharge
Visa Purchase,4835-****-****-1234  Df,Countdown,,,-45.90,30/11/2026,,
Direct Credit,Orion Ltd,Invoice,1181,INV1181,2100.00,27/11/2026,,
Automatic Payment,Landlord,Rent,,,-640.00,16/11/2026,,`],
['Australia, debit and credit amount',
  '3 rows, 1414.10, 2026-11-16 to 2026-11-30; date: Date; debit: Debit Amount; credit: Credit Amount; balance: Balance; reference: Serial; text: Narrative', `Bank Account,Date,Narrative,Debit Amount,Credit Amount,Balance,Categories,Serial
732123456789,30/11/2026,EFTPOS PURCHASE SUPERMARKET,45.90,,1234.56,OTHER,
732123456789,27/11/2026,DEPOSIT ORION PTY LTD,,2100.00,1280.46,DEP,
732123456789,16/11/2026,WITHDRAWAL ONLINE RENT,640.00,,-819.54,PAYMENT,`],
['Canada, a column for each currency',
  '3 rows, 1339.67, 2026-11-16 to 2026-11-30; date: Transaction Date; amount: CAD$; reference: Cheque Number; text: Description 1 + Description 2', `"Account Type","Account Number","Transaction Date","Cheque Number","Description 1","Description 2","CAD$","USD$"
Chequing,01234-5678901,11/16/2026,,"ONLINE BANKING PAYMENT - 1234","CITY POWER",-120.33,,
Chequing,01234-5678901,11/27/2026,,"PAYROLL DEPOSIT","ORION INC",2100.00,,
Chequing,01234-5678901,11/30/2026,102,"CHEQUE","",-640.00,,`],
['Canada, without headings',
  '3 rows, 1339.67, 2026-11-16 to 2026-11-30; date: column 1; debit: column 3; credit: column 4; balance: column 5; text: column 2', `11/30/2026,CHQ#00102,640.00,,1339.67
11/27/2026,ORION INC PAY,,2100.00,1979.67
11/16/2026,CITY POWER BPY,120.33,,-120.33`],
['Japan, paid out and paid in',
  '3 rows, 292260.00, 2026-11-16 to 2026-11-30; date: 日付; debit: 支払い金額; credit: 預かり金額; balance: 差引残高; text: 摘要 + 摘要内容', `"日付","摘要","摘要内容","支払い金額","預かり金額","差引残高","メモ","未資金化区分","入払区分"
"2026/11/16","口座振替","デンリョク","12,340","","487,660","","","支払い"
"2026/11/25","給与","カ)オリオン","","310,000","797,660","","","預かり"
"2026/11/30","カード","","5,400","","792,260","","","支払い"`],
['China, payment app with notes above the table',
  '3 rows, 1990.10, 2026-11-16 to 2026-11-30; date: 交易时间; amount: 金额; direction: 收/支; status: 交易状态; reference: 交易订单号; text: 交易对方 + 商品说明', `------------------------------------------------------------------------------------
导出信息：
姓名：猎户座
起始时间：[2026-11-01 00:00:00]    终止时间：[2026-11-30 23:59:59]
共3笔记录
------------------------支付平台  电子客户回单------------------------
交易时间,交易分类,交易对方,对方账号,商品说明,收/支,金额,收/付款方式,交易状态,交易订单号,商家订单号,备注,
2026-11-30 18:20:11,餐饮美食,外卖平台,f***@example.com,外卖平台订单-26113011,支出,45.90,信用付,交易成功,2026113022001412345${T},MT11${T},,
2026-11-27 09:10:45,收入,客户甲,a***@example.com,转账,收入,2100.00,余额,交易成功,2026112722001412346${T},${T},,
2026-11-16 12:00:01,日用百货,网店,s***@example.com,纸巾,支出,64.00,余额,交易成功,2026111622001412347${T},T200P1${T},,`],
['South Korea, zeros in the empty column',
  '3 rows, 1930100.00, 2026-11-16 to 2026-11-30; date: 거래일시; debit: 출금액; credit: 입금액; balance: 잔액; text: 적요 + 보낸분/받는분 + 송금메모', `거래일시,적요,보낸분/받는분,송금메모,출금액,입금액,잔액,거래점,구분
2026.11.30 18:20:11,체크카드,커피숍,,"5,900",0,"1,994,100",카드사,
2026.11.27 09:10:45,전자금융,오리온,급여,0,"2,000,000","2,000,000",은행,
2026.11.16 12:00:01,자동이체,전기요금,,"64,000",0,0,수원,`],
['Türkiye, account statement',
  '3 rows, 12040.10, 2026-11-16 to 2026-11-30; date: Tarih; amount: Tutar; balance: Bakiye; reference: Dekont No; text: Açıklama', `Hesap Hareketleri
Müşteri Adı Soyadı;ORION LTD STI
IBAN;TR33 0006 2000 0001 2345 6789 01
Tarih Aralığı;01/11/2026 - 30/11/2026

Tarih;Açıklama;Etiket;Tutar;Bakiye;Dekont No
30/11/2026;MARKET TIC AS POS HARCAMASI;Market;-459,90;24.540,10;S26113012
27/11/2026;GELEN HAVALE CELIK LOJISTIK FATURA 1181;;25.000,00;25.000,00;H26112701
16/11/2026;KIRA ODEMESI;Kira;-12.500,00;0,00;H26111609`],
['accounting program, report by account',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; amount: Amount; balance: Balance; reference: Num; text: Name + Memo/Description', `Orion LLC,,,,,,,,
Transaction Detail by Account,,,,,,,,
"November 1-30, 2026",,,,,,,,
,,,,,,,,
,Date,Transaction Type,Num,Name,Memo/Description,Split,Amount,Balance
Checking,,,,,,,,
,11/02/2026,Deposit,,Client A,,Accounts Receivable,"1,200.00","1,200.00"
,11/16/2026,Check,2041,City Power,Electricity,Utilities,-125.40,"1,074.60"
,11/27/2026,Bill Payment (Check),2042,Stationery,,Accounts Payable,-46.12,"1,028.48"
Total for Checking,,,,,,,"$1,028.48",
,,,,,,,,
"Tuesday, Dec 01, 2026 09:12:33 AM GMT-8 - Accrual Basis",,,,,,,,`],
['accounting program, opening and closing balance',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; debit: Credit; credit: Debit; balance: Running Balance; reference: Reference; text: Description', `Account Transactions,,,,,,,,
Orion Ltd,,,,,,,,
For the period 1 November 2026 to 30 November 2026,,,,,,,,
,,,,,,,,
Date,Source,Description,Reference,Debit,Credit,Running Balance,Gross,GST
,,,,,,,,
Business Bank Account,,,,,,,,
Opening Balance,,,,"1,000.00",0.00,"1,000.00",0.00,0.00
2 Nov 2026,Receive Money,Client A,INV-0042,"1,200.00",0.00,"2,200.00","1,200.00",0.00
16 Nov 2026,Spend Money,City Power - Electricity,,0.00,125.40,"2,074.60",(125.40),0.00
27 Nov 2026,Payable Payment,Payment: Stationery,BILL-88,0.00,46.12,"2,028.48",(46.12),0.00
Total Business Bank Account,,,,"1,200.00",171.52,"2,028.48","1,028.48",0.00
Closing Balance,,,,"2,028.48",0.00,"2,028.48",0.00,0.00
Total,,,,"1,200.00",171.52,"1,028.48","1,028.48",0.00`],
['accounting system, minus after the number',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Doc. Date; currency: LCurr; amount: Amount in local cur.; reference: DocumentNo; text: Text', `${T}St${T}Assignment${T}DocumentNo${T}Type${T}Doc. Date${T}Pstng Date${T}PK${T}Amount in local cur.${T}LCurr${T}Clrng doc.${T}Text
${T}${T}${T}${T}${T}${T}${T}${T}${T}${T}${T}
${T}@5B@${T}20261102${T}1400000123${T}DZ${T}02.11.2026${T}02.11.2026${T}40${T}        1.200,00 ${T}EUR${T}${T}Client A INV-0042
${T}@5B@${T}20261116${T}1500000077${T}KZ${T}13.11.2026${T}16.11.2026${T}50${T}          125,40-${T}EUR${T}${T}City Power
${T}@5B@${T}20261127${T}1500000078${T}KZ${T}27.11.2026${T}27.11.2026${T}50${T}           46,12-${T}EUR${T}${T}Stationery
*${T}${T}${T}${T}${T}${T}${T}${T}        1.028,48 ${T}EUR${T}${T}`],
['online shop, payouts',
  '3 rows, 112.27, 2026-11-27 to 2026-11-28; date: Transaction Date; currency: Currency; amount: Net; status: Payout Status; reference: Order; text: Type', `Transaction Date,Type,Order,Card Brand,Card Source,Payout Status,Payout Date,Payout ID,Available On,Amount,Fee,Net,Checkout,Payment Method Name,Presentment Amount,Presentment Currency,Currency
2026-11-27 10:12:01 -0500,charge,#1181,visa,online,paid,2026-11-30,99123456,2026-11-30,59.00,2.01,56.99,#312,card,59.00,USD,USD
2026-11-27 12:44:19 -0500,charge,#1182,master,online,paid,2026-11-30,99123456,2026-11-30,118.00,3.72,114.28,#313,card,118.00,USD,USD
2026-11-28 08:01:55 -0500,refund,#1177,visa,online,paid,2026-11-30,99123456,2026-11-30,-59.00,0.00,-59.00,#308,card,-59.00,USD,USD`],
['budget program, outflow and inflow',
  '3 rows, 1028.48, 2026-11-16 to 2026-11-30; date: Date; debit: Outflow; credit: Inflow; text: Payee + Memo', `"Account","Flag","Date","Payee","Category Group/Category","Category Group","Category","Memo","Outflow","Inflow","Cleared"
"Checking","","11/30/2026","Stationery","Office: Supplies","Office","Supplies","",$46.12,$0.00,"Cleared"
"Checking","","11/27/2026","Client A","Inflow: Ready to Assign","Inflow","Ready to Assign","INV-0042",$0.00,"$1,200.00","Cleared"
"Checking","","11/16/2026","City Power","Office: Utilities","Office","Utilities","",$125.40,$0.00,"Uncleared"`],
['marketplace, settlement',
  '3 rows, 21.45, 2026-11-20 to 2026-11-20; date: posted-date; amount: amount; text: amount-description', `settlement-id${T}settlement-start-date${T}settlement-end-date${T}deposit-date${T}total-amount${T}currency${T}transaction-type${T}order-id${T}merchant-order-id${T}amount-type${T}amount-description${T}amount${T}posted-date${T}posted-date-time${T}sku${T}quantity-purchased
12345678901${T}2026-11-13 12:00:00 UTC${T}2026-11-27 12:00:00 UTC${T}2026-11-29 12:00:00 UTC${T}21.45${T}USD${T}${T}${T}${T}${T}${T}${T}${T}${T}${T}
12345678901${T}${T}${T}${T}${T}${T}Order${T}111-2223334-5556667${T}111-2223334-5556667${T}ItemPrice${T}Principal${T}29.95${T}2026-11-20${T}2026-11-20 08:11:12 UTC${T}SKU1${T}1
12345678901${T}${T}${T}${T}${T}${T}Order${T}111-2223334-5556667${T}111-2223334-5556667${T}ItemFees${T}Commission${T}-4.49${T}2026-11-20${T}2026-11-20 08:11:12 UTC${T}SKU1${T}1
12345678901${T}${T}${T}${T}${T}${T}Order${T}111-2223334-5556667${T}111-2223334-5556667${T}ItemFees${T}FBAPerUnitFulfillmentFee${T}-4.01${T}2026-11-20${T}2026-11-20 08:11:12 UTC${T}SKU1${T}1`],
['Germany, bookings with a letter for the side',
  '3 rows, -1028.48; currency: WKZ Umsatz; amount: Umsatz (ohne Soll/Haben-Kz); direction: Soll/Haben-Kennzeichen; reference: Belegfeld 1; text: Buchungstext', `Umsatz (ohne Soll/Haben-Kz);Soll/Haben-Kennzeichen;WKZ Umsatz;Kurs;Basis-Umsatz;WKZ Basis-Umsatz;Konto;Gegenkonto (ohne BU-Schlüssel);BU-Schlüssel;Belegdatum;Belegfeld 1;Belegfeld 2;Skonto;Buchungstext
1200,00;"S";"EUR";;;"";1800;10042;"";0211;"RE-0042";"";;"Kunde A"
125,40;"H";"EUR";;;"";1800;70001;"";1611;"ER-771";"";;"Stadtwerke"
46,12;"H";"EUR";;;"";1800;70002;"";2711;"ER-772";"";;"Stationery"`],
['Germany, app bank',
  '3 rows, 1535.14, 2026-11-02 to 2026-11-27; date: Booking Date; valueDate: Value Date; amount: Amount (EUR); reference: Payment Reference; text: Partner Name', `"Booking Date","Value Date","Partner Name","Partner Iban",Type,"Payment Reference","Account Name","Amount (EUR)","Original Amount","Original Currency","Exchange Rate"
2026-11-02,2026-11-02,"Vermieter GbR",DE123,"Debit Transfer","Miete November","Main Account",-850.00,,,
2026-11-13,2026-11-15,"AIRLINE DUBLIN",,Presentment,,"Main Account",-64.98,64.98,EUR,1
2026-11-27,2026-11-27,"Orion GmbH",DE456,"Credit Transfer","Gehalt 11/26","Main Account",2450.12,,,`],
['United Kingdom, currency in the headings',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; amount: Amount (GBP); balance: Balance (GBP); reference: Reference; text: Counter Party', `Date,Counter Party,Reference,Type,Amount (GBP),Balance (GBP),Spending Category,Notes
02/11/2026,Northwind Ltd,INV 0042,FASTER PAYMENT,1200.00,1200.00,INCOME,
16/11/2026,City Power,DD 99123,DIRECT DEBIT,-125.40,1074.60,BILLS_AND_SERVICES,
27/11/2026,Stationery,STATIONERY 12 LONDON,CONTACTLESS,-46.12,1028.48,SHOPPING,`],
['United Kingdom, paid out and paid in',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; debit: Paid out; credit: Paid in; balance: Balance; text: Description', `"Account Name:","Current account ****12345"
"Account Balance:","£1,028.48"
"Available Balance: ","£1,028.48"

"Date","Transaction type","Description","Paid out","Paid in","Balance"
"27 Nov 2026","Visa purchase","STATIONERY 12","£46.12","","£1,028.48"
"16 Nov 2026","Direct debit","CITY POWER","£125.40","","£1,074.60"
"02 Nov 2026","Bank credit","NORTHWIND LTD","","£1,200.00","£1,200.00"`, 'latin1'],
['Netherlands, without headings',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: column 3; currency: column 2; amount: column 7; balance: column 5; text: column 8', `123456789${T}EUR${T}20261102${T}0,00${T}1200,00${T}20261102${T}1200,00${T}SEPA Overboeking  IBAN: NL91BANK0417164300 Naam: ORION BV Omschrijving: FACT 42
123456789${T}EUR${T}20261116${T}1200,00${T}1074,60${T}20261116${T}-125,40${T}SEPA Incasso ELEKTRICITEIT
123456789${T}EUR${T}20261127${T}1074,60${T}1028,48${T}20261127${T}-46,12${T}BEA NR:XX STATIONERY`],
['Netherlands, interest date',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; amount: Amount; text: Counterparty + Name + Description', `"Date","Interest Date","Amount","Account","Counterparty","Name","Description"
"2026-11-02","2026-11-02","1,200.00","NL01BANK","NL91BANK","Orion BV","Factuur 42"
"2026-11-16","2026-11-16","-125.40","NL01BANK","NL11BANK","Elektriciteit","Termijn"
"2026-11-27","2026-11-27","-46.12","NL01BANK","","Stationery","Betaling"`],
['Belgium',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date de comptabilisation; valueDate: Date valeur; currency: Devise; amount: Montant; reference: Numéro de transaction; text: Nom contrepartie contient + Transaction + Communications', `Compte;Date de comptabilisation;Numéro d'extrait;Numéro de transaction;Compte contrepartie;Nom contrepartie contient;Rue et numéro;Code postal et localité;Transaction;Date valeur;Montant;Devise;BIC;Code pays;Communications
BE68539007547034;02/11/2026;11;42;BE71096123456769;ORION SA;;;VIREMENT ORION SA FACTURE 42;02/11/2026;1200,00;EUR;BANKBEBB;BE;FACTURE 42
BE68539007547034;16/11/2026;11;43;BE71096123456770;ELECTRICITE;;;DOMICILIATION ELECTRICITE;16/11/2026;-125,40;EUR;BANKBEBB;BE;
BE68539007547034;27/11/2026;11;44;;;;;PAIEMENT CARTE STATIONERY;26/11/2026;-46,12;EUR;;;`, 'latin1'],
['France, three dates',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-26; date: Date operation; valueDate: Date de valeur; debit: Debit; credit: Credit; reference: Reference; text: Libelle simplifie + Libelle operation + Informations complementaires', `Date de comptabilisation;Libelle simplifie;Libelle operation;Reference;Informations complementaires;Type operation;Categorie;Sous categorie;Debit;Credit;Date operation;Date de valeur;Pointage operation
02/11/2026;ORION SAS;VIR SEPA ORION SAS;K1A2B3;FACT 42;Virement recu;Revenus;Autres;;+1200,00;02/11/2026;02/11/2026;0
16/11/2026;ELECTRICITE;PRLV ELECTRICITE;K1A2B4;;Prelevement;Logement;Energie;-125,40;;16/11/2026;16/11/2026;0
27/11/2026;STATIONERY;CB STATIONERY FACT 261126;K1A2B5;;Carte bancaire;Achats;Bureau;-46,12;;26/11/2026;27/11/2026;0`],
['Italy, money in before money out',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Data_Operazione; valueDate: Data_Valuta; debit: Uscite; credit: Entrate; status: Stato; text: Descrizione + Descrizione_Completa', `Conto Corrente: 1234567
Intestazione Conto Corrente: ORION SRL

Data_Operazione;Data_Valuta;Entrate;Uscite;Descrizione;Descrizione_Completa;Stato;Moneymap
02/11/2026;02/11/2026;1200,00;;Bonifico SEPA Italia;Ord: Orion Srl Causale: Fatt 42;Contabilizzato;Altre entrate
16/11/2026;16/11/2026;;-125,40;SEPA Direct Debit;Energia Srl;Contabilizzato;Casa
27/11/2026;27/11/2026;;-46,12;PagoBancomat;Stationery Milano;Contabilizzato;Ufficio`],
['Spain, two currency columns',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Fecha; valueDate: F.Valor; currency: Divisa; amount: Importe; balance: Disponible; text: Concepto + Movimiento + Observaciones', `Últimos movimientos

F.Valor;Fecha;Concepto;Movimiento;Importe;Divisa;Disponible;Divisa;Observaciones
02/11/2026;02/11/2026;Transferencia recibida;Orion sl;1200;EUR;1200;EUR;Factura 42
16/11/2026;16/11/2026;Adeudo;Electricidad;-125,4;EUR;1074,6;EUR;
26/11/2026;27/11/2026;Pago con tarjeta;Stationery;-46,12;EUR;1028,48;EUR;`],
['Portugal, type beside the amount',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Data de lançamento; valueDate: Data-valor; currency: Divisa; amount: Montante; balance: Saldo disponível; text: Descrição', `Data de lançamento;Data-valor;Descrição;Montante;Tipo;Saldo disponível;Divisa
02-11-2026;02-11-2026;TRF DE ORION LDA;1.200,00;Crédito;1.200,00;EUR
16-11-2026;16-11-2026;DD ELETRICIDADE;-125,40;Débito;1.074,60;EUR
27-11-2026;26-11-2026;COMPRA STATIONERY;-46,12;Débito;1.028,48;EUR`],
['Brazil, credit before debit',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Data; debit: Débito (R$); credit: Crédito (R$); balance: Saldo (R$); reference: Docto.; text: Histórico', `Extrato de: Ag: 1234 | Conta: 12345-6
Data;Histórico;Docto.;Crédito (R$);Débito (R$);Saldo (R$);
01/11/2026;SALDO ANTERIOR;;;;0,00;
02/11/2026;TED ORION LTDA;0042;1.200,00;;1.200,00;
16/11/2026;CONTA DE LUZ ENERGIA;1234567;;-125,40;1.074,60;
27/11/2026;COMPRA CARTAO STATIONERY;7654321;;-46,12;1.028,48;
Total;;;1.200,00;-171,52;1.028,48;`, 'latin1'],
['Poland, description over several columns',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Data operacji; valueDate: Data waluty; currency: Waluta; amount: Kwota; balance: Saldo po transakcji; text: Opis transakcji + column 8 + column 9', `"Data operacji","Data waluty","Typ transakcji","Kwota","Waluta","Saldo po transakcji","Opis transakcji","","",""
"2026-11-27","2026-11-26","Płatność kartą","-46.12","PLN","+1028.48","Tytuł: 000123 STATIONERY","Lokalizacja: Adres: STATIONERY","",""
"2026-11-16","2026-11-16","Polecenie Zapłaty","-125.40","PLN","+1074.60","Rachunek odbiorcy: 12","Nazwa odbiorcy: ENERGIA","Tytuł: FV 88",""
"2026-11-02","2026-11-02","Przelew na konto","+1200.00","PLN","+1200.00","Rachunek nadawcy: 99","Nazwa nadawcy: ORION","Tytuł: FV 42",""`],
['Czechia, facts above the table',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Datum; currency: Měna; amount: Objem; reference: VS; text: Název protiúčtu + Poznámka', `"accountId";"2000123456"
"currency";"CZK"
"openingBalance";"0,00"
"closingBalance";"1028,48"

"ID pohybu";"Datum";"Objem";"Měna";"Protiúčet";"Název protiúčtu";"Kód banky";"KS";"VS";"SS";"Poznámka";"Zpráva pro příjemce";"Typ"
"26123456789";"02.11.2026";"1200,00";"CZK";"123";"Orion s.r.o.";"0100";"";"202642";"";"faktura";"";"Bezhotovostní příjem"
"26123456790";"16.11.2026";"-125,40";"CZK";"456";"ELEKTRINA";"0800";"";"99123";"";"";"";"Inkaso"
"26123456791";"27.11.2026";"-46,12";"CZK";"";"";"";"";"";"";"Nákup: STATIONERY";"";"Platba kartou"`],
['Hungary, whole numbers and a letter for the side',
  '3 rows, 1029.00, 2026-11-02 to 2026-11-27; date: Könyvelés dátuma; currency: Devizanem; amount: Összeg; balance: Könyvelt egyenleg; text: Ellenoldali név + Közlemény', `Számlaszám;Terhelés/jóváírás;Összeg;Devizanem;Könyvelés dátuma;Értéknap;Könyvelt egyenleg;Forgalom;Ellenoldali számlaszám;Ellenoldali név;Közlemény
117;J;1200;HUF;2026.11.02;2026.11.02;1200;1;118;Orion Kft;42. számla
117;T;-125;HUF;2026.11.16;2026.11.16;1075;2;119;ARAM;
117;T;-46;HUF;2026.11.27;2026.11.27;1029;3;;;STATIONERY VÁSÁRLÁS`],
['Sweden, row numbers',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Bokföringsdag; valueDate: Valutadag; currency: Valuta; amount: Belopp; balance: Bokfört saldo; text: Referens + Beskrivning', `* Transaktioner Period 2026-11-01 – 2026-11-30 Skapad 2026-12-01 08:15 CET
Radnummer,Clearingnummer,Kontonummer,Produkt,Valuta,Bokföringsdag,Transaktionsdag,Valutadag,Referens,Beskrivning,Belopp,Bokfört saldo
1,81234,1234567890,Privatkonto,SEK,2026-11-27,2026-11-26,2026-11-27,STATIONERY,STATIONERY,-46.12,1028.48
2,81234,1234567890,Privatkonto,SEK,2026-11-16,2026-11-16,2026-11-16,Elektriciteit,Autogiro,-125.40,1074.60
3,81234,1234567890,Privatkonto,SEK,2026-11-02,2026-11-02,2026-11-02,Faktura 42,Insättning,1200.00,1200.00`, 'latin1'],
['Norway',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Dato; debit: Ut fra konto; credit: Inn på konto; text: Forklaring', `"Dato";"Forklaring";"Rentedato";"Ut fra konto";"Inn på konto"
"27.11.2026";"Varekjøp Stationery Oslo";"26.11.2026";"46,12";""
"16.11.2026";"Avtalegiro Strom";"16.11.2026";"125,40";""
"02.11.2026";"Fra Orion AS Faktura 42";"02.11.2026";"";"1.200,00"`, 'latin1'],
['Denmark',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Dato; amount: Beløb; balance: Saldo; status: Status; text: Tekst', `"Dato";"Tekst";"Beløb";"Saldo";"Status";"Afstemt"
"02.11.2026";"Orion ApS faktura 42";"1.200,00";"1.200,00";"Udført";"Nej"
"16.11.2026";"Ørsted";"-125,40";"1.074,60";"Udført";"Nej"
"27.11.2026";"Dankort-nota Stationery";"-46,12";"1.028,48";"Udført";"Nej"`, 'latin1'],
['Finland',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Kirjauspäivä; amount: Määrä EUROA; reference: Viite; text: Saaja/Maksaja + Viesti', `"Kirjauspäivä";"Arvopäivä";"Määrä EUROA";"Laji";"Selitys";"Saaja/Maksaja";"Saajan tilinumero";"Saajan pankin BIC";"Viite";"Viesti";"Arkistointitunnus"
2026-11-02;2026-11-02;1200,00;506;"TILISIIRTO";"ORION OY";"FI12";"BANKFIHH";"ref=00000000000000000426";"Lasku 42";"20261102/5UTH01/000042"
2026-11-16;2026-11-16;-125,40;106;"TILISIIRTO";"SAHKO OY";"FI34";"BANKFIHH";"";"";"20261116/5UTH01/000043"
2026-11-27;2026-11-26;-46,12;162;"KORTTIOSTO";"STATIONERY";"";"";"";"";"20261127/5UTH01/000044"`],
['Russia, card',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Дата операции; amount: Сумма в валюте счёта; balance: Остаток по счёту; text: Описание операции', `Дата операции;Дата обработки транзакции;Код авторизации;Категория;Описание операции;Сумма в валюте счёта;Остаток по счёту
27.11.2026;28.11.2026;123456;Прочие операции;STATIONERY MOSCOW RUS;-46,12;1 028,48
16.11.2026;16.11.2026;234567;Коммунальные платежи;ЭНЕРГОСБЫТ;-125,40;1 074,60
02.11.2026;02.11.2026;345678;Перевод;ООО ОРИОН СЧЕТ 42;+1 200,00;1 200,00`],
['Russia, ledger card',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Период; debit: Кредит; credit: Дебет; balance: Текущее сальдо; text: Документ', `Карточка счета 51 за Ноябрь 2026 г.
Период;Документ;Аналитика Дт;Аналитика Кт;Дебет;Кредит;Текущее сальдо
Сальдо на начало;;;;;;0,00
02.11.2026;Поступление на расчетный счет 0042;Основной;ООО Орион;1 200,00;;1 200,00
16.11.2026;Списание с расчетного счета 0077;Энергосбыт;Основной;;125,40;1 074,60
27.11.2026;Списание с расчетного счета 0078;Stationery;Основной;;46,12;1 028,48
Обороты за период и сальдо на конец;;;;1 200,00;171,52;1 028,48`],
['Ukraine, card in two currencies',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Дата; currency: Валюта картки; amount: Сума в валюті картки; balance: Залишок на кінець періоду; text: Опис операції', `Виписка по картках за період 01.11.2026 - 30.11.2026
Дата;Категорія;Картка;Опис операції;Сума в валюті картки;Валюта картки;Сума в валюті транзакції;Валюта транзакції;Залишок на кінець періоду;Валюта залишку
27.11.2026 18:11:02;Канцтовари;5168;STATIONERY;-46.12;UAH;46.12;UAH;1028.48;UAH
16.11.2026 09:00:00;Комунальні;5168;SVITLO;-125.40;UAH;125.40;UAH;1074.60;UAH
02.11.2026 12:30:00;Зарахування;5168;ТОВ ОРІОН РАХУНОК 42;1200.00;UAH;1200.00;UAH;1200.00;UAH`],
['Türkiye, time joined to the date',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Tarih/Saat; amount: İşlem Tutarı*; balance: Bakiye; reference: Dekont/Fiş No; text: Açıklama + Karşı Hesap Unvan', `Hesap Özeti
Şube Kodu;1234

Tarih/Saat;Kanal/Şube;İşlem Tutarı*;Bakiye;Ek Bilgi;İşlem;İşlem Tipi;Açıklama;Dekont/Fiş No;Karşı Hesap Unvan
02/11/2026-10:12:31;İnternet;1.200,00;1.200,00;;Gelen;Havale;ORION LTD FATURA 42;0042;ORION LTD STI
16/11/2026-09:00:00;Otomatik;-125,40;1.074,60;;Giden;Otomatik Ödeme;ELEKTRIK;0043;ELEKTRIK
27/11/2026-18:11:02;Mobil;-46,12;1.028,48;;Giden;Kart;STATIONERY;0044;`],
['Türkiye, debit and credit',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Tarih; debit: Borç; credit: Alacak; balance: Bakiye; reference: Fiş No; text: Açıklama', `Tarih;Fiş No;Açıklama;Borç;Alacak;Bakiye
02.11.2026;S00042;ORION LTD FATURA 42;;1.200,00;1.200,00
16.11.2026;S00043;ELEKTRIK;125,40;;1.074,60
27.11.2026;S00044;STATIONERY;46,12;;1.028,48`],
['Türkiye, ledger with the side of the balance',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Tarih; debit: Alacak; credit: Borç; balance: Bakiye; direction: B/A; reference: Evrak No; text: Açıklama', `102 BANKALAR
102.01 BANKA HESABI
Tarih;Fiş Türü;Fiş No;Evrak No;Açıklama;Borç;Alacak;Bakiye;B/A
02.11.2026;Mahsup;00012;FTR42;ORION LTD TAHSILAT;1.200,00;0,00;1.200,00;B
16.11.2026;Mahsup;00015;E771;ELEKTRIK;0,00;125,40;1.074,60;B
27.11.2026;Mahsup;00019;E772;STATIONERY;0,00;46,12;1.028,48;B
TOPLAM;;;;;1.200,00;171,52;1.028,48;B`],
['India, Cr and Dr in a column',
  '3 rows, 102848.00, 2026-11-02 to 2026-11-27; date: Txn Posted Date; valueDate: Value Date; amount: Transaction Amount(INR); balance: Available Balance(INR); direction: Cr/Dr; reference: Transaction ID; text: Description', `DETAILED STATEMENT
Transactions List - ORION PVT LTD (INR) - 001234567890

No.,Transaction ID,Value Date,Txn Posted Date,ChequeNo.,Description,Cr/Dr,Transaction Amount(INR),Available Balance(INR)
1,S12345,02/11/2026,02/11/2026 10:12:31 AM,-,NEFT-ORION INV 42,CR,"1,20,000.00","1,20,000.00"
2,S12346,16/11/2026,16/11/2026 09:00:00 AM,-,BIL/CITY POWER,DR,"12,540.00","1,07,460.00"
3,S12347,27/11/2026,27/11/2026 06:11:02 PM,000123,CLG/STATIONERY,DR,"4,612.00","1,02,848.00"`],
['India, ledger with To and By',
  '3 rows, -1028.48, 2026-11-02 to 2026-11-27; date: Date; debit: Debit; credit: Credit; text: Particulars + column 3', `Orion Bank Account
Ledger Account
1-Nov-2026 to 30-Nov-2026

Date,Particulars,,Vch Type,Vch No.,Debit,Credit
2-Nov-2026,To,Client A,Receipt,42,1200.00,
16-Nov-2026,By,City Power,Payment,77,,125.40
27-Nov-2026,By,Stationery,Payment,78,,46.12
,,,,,1200.00,171.52
,By,Closing Balance,,,,1028.48
,,,,,1200.00,1200.00`],
['Singapore, three reference columns',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Transaction Date; debit: Debit Amount; credit: Credit Amount; text: Reference + Transaction Ref1 + Transaction Ref2 + Transaction Ref3', `Account Details For:,Business Account 123-456789-0
Statement as at:,30 Nov 2026
Available Balance:,1028.48

Transaction Date,Reference,Debit Amount,Credit Amount,Transaction Ref1,Transaction Ref2,Transaction Ref3
27 Nov 2026,POS,46.12, ,STATIONERY SI SGP 26NOV,4628-4500,
16 Nov 2026,ITR,125.40, ,SP SERVICES,,
02 Nov 2026,ICT, ,1200.00,ORION PTE LTD,INV 42,OTHR`],
['Singapore, description on a second row',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Transaction date; valueDate: Value date; debit: Withdrawals (SGD); credit: Deposits (SGD); text: Description', `Transaction date,Value date,Description,Withdrawals (SGD),Deposits (SGD)
27/11/2026,27/11/2026,DEBIT PURCHASE,46.12,
,,xx-1234 STATIONERY,,
16/11/2026,16/11/2026,GIRO,125.40,
,,SP SERVICES,,
02/11/2026,02/11/2026,FAST PAYMENT,,"1,200.00"
,,ORION PTE LTD INV 42,,`],
['China, bank',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: 交易日期; debit: 支出; credit: 收入; balance: 余额; text: 交易备注', `# 银行交易记录
# 账号: [6214********1234]
交易日期,交易时间,收入,支出,余额,交易类型,交易备注
20261127,18:11:02,,46.12,1028.48,快捷支付,文具店
20261116,09:00:00,,125.40,1074.60,代扣,电力公司
20261102,12:30:00,1200.00,,1200.00,转账汇款,猎户座公司 发票42`],
['China, payment app',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: 交易时间; amount: 金额(元); direction: 收/支; status: 当前状态; reference: 交易单号; text: 交易对方 + 商品 + 备注', `支付账单明细,,,,,,,,,,
----------------------支付账单明细列表--------------------,,,,,,,,,,
交易时间,交易类型,交易对方,商品,收/支,金额(元),支付方式,当前状态,交易单号,商户单号,备注
2026-11-27 18:11:02,商户消费,文具店,文具,支出,¥46.12,零钱,支付成功,4200001234202611271234567890${T},10001${T},"/"
2026-11-16 09:00:00,商户消费,电力公司,电费,支出,¥125.40,零钱,支付成功,4200001234202611161234567890${T},10002${T},"/"
2026-11-02 12:30:00,转账,猎户座,"/",收入,¥1200.00,/,已存入零钱,1000050001202611021234567890${T},"/",发票42`],
['Japan, one amount column',
  '3 rows, 1029.00, 2026-11-02 to 2026-11-27; date: 取引日; amount: 入出金(円); balance: 取引後残高(円); text: 入出金内容', `取引日,入出金(円),取引後残高(円),入出金内容
20261102,1200,1200,カ)オリオン
20261116,-125,1075,デンリョク
20261127,-46,1029,ＶＩＳＡデビット ブンボウグテン`],
['Japan, thousands that look like cents',
  '3 rows, 29.00, 2026-11-02 to 2026-11-27; date: 取引日; amount: 入出金; balance: 残高; text: 入出金先内容', `"取引日","入出金","残高","入出金先内容"
"2026/11/02","1,200","1,200","オリオン"
"2026/11/16","-1,125","75","電力会社"
"2026/11/27","-46","29","ブンボウグテン"`],
['South Korea, row numbers',
  '3 rows, 1029.00, 2026-11-02 to 2026-11-27; date: 거래일자; debit: 출금(원); credit: 입금(원); balance: 잔액(원); text: 적요 + 내용', `No,거래일자,거래시간,적요,출금(원),입금(원),내용,잔액(원),거래점
1,2026-11-27,18:11:02,체크,"46",0,문구점,"1,029",본점
2,2026-11-16,09:00:00,지로,"125",0,전기요금,"1,075",본점
3,2026-11-02,12:30:00,타행IB,0,"1,200",오리온,"1,200",본점`],
['Indonesia, CR and DB without a heading',
  '3 rows, 1028480.00, 2026-11-02 to 2026-11-27; date: Tanggal; amount: Jumlah; balance: Saldo; direction: column 5; text: Keterangan', `No. Rekening : ,1234567890
Nama : ,PT ORION
Tanggal,Keterangan,Cabang,Jumlah,,Saldo
02/11/2026,TRSF E-BANKING CR INV 42,0000,"1,200,000.00",CR,"1,200,000.00"
16/11/2026,DB OTOMATIS PLN,0000,"125,400.00",DB,"1,074,600.00"
27/11/2026,KARTU DEBIT STATIONERY,0000,"46,120.00",DB,"1,028,480.00"
Saldo Awal : ,0.00
Mutasi Debet : ,"171,520.00",2
Mutasi Kredit : ,"1,200,000.00",1
Saldo Akhir : ,"1,028,480.00"`],
['Vietnam',
  '3 rows, 1028480.00, 2026-11-02 to 2026-11-27; date: Ngày giao dịch; debit: Số tiền ghi nợ; credit: Số tiền ghi có; balance: Số dư; reference: Số tham chiếu; text: Mô tả', `SAO KÊ TÀI KHOẢN
Ngày giao dịch,Số tham chiếu,Số tiền ghi nợ,Số tiền ghi có,Số dư,Mô tả
02/11/2026,5078-42,,"1,200,000","1,200,000",ORION TT HD 42
16/11/2026,5078-43,"125,400",,"1,074,600",DIEN
27/11/2026,5078-44,"46,120",,"1,028,480",STATIONERY`],
['Thailand',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: วันที่; debit: ถอนเงิน; credit: ฝากเงิน; balance: ยอดคงเหลือ; text: รายการ + รายละเอียด', `วันที่,เวลา,รายการ,ถอนเงิน,ฝากเงิน,ยอดคงเหลือ,ช่องทาง,รายละเอียด
02-11-26,12:30,รับโอนเงิน,,"1,200.00","1,200.00",APP,จาก ORION
16-11-26,09:00,ชำระเงิน,125.40,,"1,074.60",APP,MEA
27-11-26,18:11,ชำระเงิน,46.12,,"1,028.48",EDC,STATIONERY`],
['United Arab Emirates, Cr joined to the balance',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Transaction Date; valueDate: Value Date; debit: Debit; credit: Credit; balance: Running Balance; reference: Transaction Reference; text: Narration', `Transaction Date,Value Date,Narration,Transaction Reference,Debit,Credit,Running Balance
27-Nov-2026,27-Nov-2026,POS-PURCHASE STATIONERY DUBAI,129FT001,46.12 ,,1028.48Cr
16-Nov-2026,16-Nov-2026,POWER BILL,129FT002,125.40 ,,1074.60Cr
02-Nov-2026,02-Nov-2026,TRANSFER ORION FZE INV 42,129FT003,,1200.00 ,1200.00Cr`],
['Israel',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: תאריך; debit: בחובה; credit: בזכות; balance: היתרה בש"ח; reference: אסמכתא; text: תיאור', `תאריך,תאריך ערך,תיאור,אסמכתא,בחובה,בזכות,היתרה בש"ח
27/11/26,27/11/26,ציוד משרדי,1234,46.12,,1028.48
16/11/26,16/11/26,חברת חשמל,1235,125.40,,1074.60
02/11/26,02/11/26,העברה אוריון,1236,,1200.00,1200.00`],
['South Africa, spaces after commas',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; amount: Amount; balance: Balance; text: Description', `ACCOUNT TRANSACTION HISTORY

Name:, Orion, Pty
Account:, 62123456789, [Business]
Balance:, 1028.48, 1028.48

Date, Amount, Balance, Description
2026/11/27, -46.12, 1028.48, POS PURCHASE STATIONERY
2026/11/16, -125.40, 1074.60, POWER
2026/11/02, 1200.00, 1200.00, MAGTAPE CREDIT ORION INV 42`],
['South Africa, without headings',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: column 2; amount: column 4; text: column 5 + column 6', `ACC-NO,,0000012345678
HIST,20261102,,1200.00,MAGTAPE CREDIT,ORION INV 42,1234,0
HIST,20261116,##,-125.40,DEBIT ORDER,POWER,1234,0
HIST,20261127,,-46.12,CHEQUE CARD PURCHASE,STATIONERY,1234,0`],
['Nigeria',
  '3 rows, 1028480.00, 2026-11-02 to 2026-11-27; date: Trans Date; valueDate: Value Date; debit: Debits; credit: Credits; balance: Balance; reference: Reference; text: Remarks', `Trans Date,Value Date,Reference,Debits,Credits,Balance,Originating Branch,Remarks
02-Nov-2026,02-Nov-2026,'42,,"1,200,000.00","1,200,000.00",HEAD OFFICE,NIBSS INSTANT PAYMENT ORION
16-Nov-2026,16-Nov-2026,'43,"125,400.00",,"1,074,600.00",HEAD OFFICE,POWER
27-Nov-2026,27-Nov-2026,'44,"46,120.00",,"1,028,480.00",HEAD OFFICE,STATIONERY`],
['till system with sales, tax and tips',
  '3 rows, 105.53, 2026-11-02 to 2026-11-27; date: Date; amount: Net Total; reference: Payment ID; text: Description + Customer Name', `Date,Time,Time Zone,Gross Sales,Discounts,Net Sales,Gift Card Sales,Tax,Tip,Partial Refunds,Total Collected,Source,Card,Card Entry Methods,Cash,Square Gift Card,Other Tender,Fees,Net Total,Transaction ID,Payment ID,Card Brand,Description,Event Type,Location,Customer Name
11/02/26,10:12:31,Eastern Time,$100.00,$0.00,$100.00,$0.00,$8.00,$0.00,$0.00,$108.00,Register,$108.00,Swiped,$0.00,$0.00,$0.00,-$2.91,$105.09,TX1,P1,Visa,Notebook,Payment,Main,
11/16/26,11:00:00,Eastern Time,$50.00,$0.00,$50.00,$0.00,$4.00,$2.00,$0.00,$56.00,Register,$56.00,Chip,$0.00,$0.00,$0.00,-$1.56,$54.44,TX2,P2,Visa,Pens,Payment,Main,Till 1
11/27/26,12:00:00,Eastern Time,-$50.00,$0.00,-$50.00,$0.00,-$4.00,$0.00,$0.00,-$54.00,Register,-$54.00,Chip,$0.00,$0.00,$0.00,$0.00,-$54.00,TX3,P3,Visa,Pens,Refund,Main,Till 1`],
['payment provider with expired payments',
  '2 rows, 155.50, 2026-11-02 to 2026-11-27; date: Date; currency: Currency; amount: Amount; status: Status; reference: ID; text: Description + Consumer name', `Date,Payment method,Currency,Amount,Status,ID,Description,Consumer name,Consumer bank account,Consumer BIC,Settlement currency,Settlement amount,Settlement reference,Amount refunded
2026-11-02 10:12:31,iDEAL,EUR,"120,00",Paid,tr_1,Order 42,Client A,NL1,BANKNL2A,EUR,"120,00",1234567.2611.03,"0,00"
2026-11-16 11:00:00,iDEAL,EUR,"80,00",Expired,tr_2,Order 43,,,,,,,
2026-11-27 12:00:00,Creditcard,EUR,"35,50",Paid,tr_3,Order 44,Client B,,,EUR,"35,50",1234567.2611.03,"0,00"`],
['payment provider in German',
  '3 rows, 44.32, 2026-11-02 to 2026-11-27; date: Datum; currency: Währung; amount: Netto; balance: Guthaben; status: Status; reference: Transaktionscode; text: Name + Typ', `"Datum","Uhrzeit","Zeitzone","Name","Typ","Status","Währung","Brutto","Gebühr","Netto","Absender E-Mail-Adresse","Empfänger E-Mail-Adresse","Transaktionscode","Zugehöriger Transaktionscode","Guthaben"
"02.11.2026","10:12:31","CET","Client A","Handyzahlung","Abgeschlossen","EUR","120,00","-3,34","116,66","a@example.com","s@example.com","5TY05013RG002845M","","116,66"
"16.11.2026","11:00:00","CET","Client B","Allgemeine Zahlung","Abgeschlossen","EUR","80,00","-2,34","77,66","l@example.com","s@example.com","8MC585209K746392H","","194,32"
"27.11.2026","12:00:00","CET","","Allgemeine Abbuchung","Abgeschlossen","EUR","-150,00","0,00","-150,00","","","3GJ12345KK998877L","","44,32"`],
['invoices with net, tax and gross',
  '2 rows, 1325.40, 2026-11-02 to 2026-11-16; date: Invoice Date; currency: Currency; amount: Gross Amount; status: Status; reference: Invoice No; text: Customer', `Invoice No;Invoice Date;Due Date;Customer;Net Amount;VAT;Gross Amount;Currency;Status
INV-0042;02/11/2026;02/12/2026;Client A;1000.00;200.00;1200.00;GBP;Paid
INV-0043;16/11/2026;16/12/2026;Client B;104.50;20.90;125.40;GBP;Sent
INV-0044;27/11/2026;27/12/2026;Client C;38.43;7.69;46.12;GBP;Voided`],
['invoices in Turkish',
  '2 rows, 1325.40, 2026-11-02 to 2026-11-16; date: Fatura Tarihi; amount: Genel Toplam; status: Durum; reference: Fatura No; text: Cari Unvan', `Fatura No;Fatura Tarihi;Cari Unvan;Matrah;KDV;Genel Toplam;Durum
FTR2026000042;02.11.2026;ORION LTD;1.000,00;200,00;1.200,00;Onaylandı
FTR2026000043;16.11.2026;CELIK AS;104,50;20,90;125,40;Onaylandı
FTR2026000044;27.11.2026;STAR LTD;38,43;7,69;46,12;İptal`],
['invoices in German',
  '3 rows, 1368.50, 2026-11-02 to 2026-11-27; date: RE-Datum; amount: Brutto; status: Zahlstatus; reference: RE-Nummer; text: Kunde', `RE-Nummer;RE-Datum;Kunde;Netto;USt 19%;Brutto;Zahlstatus
RE-2026-042;02.11.2026;Orion GmbH;1.000,00;190,00;1.190,00;bezahlt
RE-2026-043;16.11.2026;Stern AG;100,00;19,00;119,00;offen
RE-2026-044;27.11.2026;Mond KG;50,00;9,50;59,50;offen`],
['accounting system, remaining amount',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Posting Date; amount: Amount; reference: Document No.; text: Description', `Posting Date,Document Type,Document No.,Bank Account No.,Description,Amount,Remaining Amount,Bal. Account Type,Bal. Account No.,Open,Entry No.
11/2/2026,Payment,BNK-0042,CHECKING,Client A INV-0042,"1,200.00","1,200.00",Customer,C0001,Yes,2817
11/16/2026,Payment,BNK-0077,CHECKING,City Power,-125.40,-125.40,Vendor,V0001,Yes,2818
11/27/2026,Payment,BNK-0078,CHECKING,Stationery,-46.12,-46.12,Vendor,V0002,Yes,2819`],
['accounting system, debit and credit in brackets',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; debit: Amount (Credit); credit: Amount (Debit); balance: Running Balance; reference: Document Number; text: Name + Memo', `Orion Inc
Parent Company
Bank Register
November 2026

Type,Date,Document Number,Name,Memo,Amount (Debit),Amount (Credit),Running Balance
Payment,11/2/2026,PYMT42,Client A,INV-0042,"$1,200.00",,"$1,200.00"
Bill Payment,11/16/2026,CHK77,City Power,Electricity,,$125.40,"$1,074.60"
Bill Payment,11/27/2026,CHK78,Stationery,,,$46.12,"$1,028.48"`],
['accounting system, signed totals',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; amount: Total Signed; status: Status; reference: Reference; text: Partner', `Date,Number,Partner,Reference,Journal,Total Signed,Total in Currency Signed,Status
2026-11-02,BNK1/2026/00042,Client A,INV/2026/00042,Bank,1200.0,1200.0,Posted
2026-11-16,BNK1/2026/00043,City Power,BILL/2026/11/0077,Bank,-125.4,-125.4,Posted
2026-11-27,BNK1/2026/00044,Stationery,BILL/2026/11/0078,Bank,-46.12,-46.12,Posted`],
['Sweden, ledger',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Bokföringsdatum; debit: Kredit; credit: Debet; balance: Saldo; reference: Verifikat; text: Benämning', `Verifikat;Bokföringsdatum;Verifikationstext;Konto;Benämning;Debet;Kredit;Saldo
A42;2026-11-02;Kund Orion faktura 42;1930;Företagskonto;1 200,00;;1 200,00
A77;2026-11-16;Elektriciteit;1930;Företagskonto;;125,40;1 074,60
A78;2026-11-27;Stationery;1930;Företagskonto;;46,12;1 028,48`],
['Greece',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Ημερομηνία; debit: Χρέωση; credit: Πίστωση; balance: Υπόλοιπο; text: Αιτιολογία', `Ημερομηνία;Αιτιολογία;Χρέωση;Πίστωση;Υπόλοιπο
02/11/2026;ORION AE ΤΙΜ 42;;1.200,00;1.200,00
16/11/2026;ΡΕΥΜΑ;125,40;;1.074,60
27/11/2026;STATIONERY;46,12;;1.028,48`],
['Serbia',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Датум; debit: Исплата; credit: Уплата; balance: Стање; text: Опис', `Датум;Опис;Исплата;Уплата;Стање
02.11.2026;ОРИОН ДОО РАЧУН 42;;1.200,00;1.200,00
16.11.2026;СТРУЈА;125,40;;1.074,60
27.11.2026;STATIONERY;46,12;;1.028,48`],
['headings in two rows',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; debit: Debit; credit: Credit; balance: Balance; text: Description', `Date;Description;Amount;;Balance
;;Debit;Credit;
02/11/2026;Client A INV 42;;1,200.00;1,200.00
16/11/2026;City Power;125.40;;1,074.60
27/11/2026;Stationery;46.12;;1,028.48`],
['headings in two rows without balance',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; debit: Out; credit: In; reference: No; text: Type', `Orion Ltd cash book

;Date;Document;;Cash;
;;No;Type;In;Out
;02/11/2026;R-42;Receipt;1,200.00;
;16/11/2026;P-77;Payment;;125.40
;27/11/2026;P-78;Payment;;46.12`],
['title and empty first column',
  '3 rows, 1371.52, 2026-11-02 to 2026-11-27; date: Date; amount: Amount; reference: Invoice; text: Supplier', `;;;;
;Payments November;;;
;Prepared by: accounts team;;;
;;;;
;Date;Supplier;Invoice;Amount
;02.11.2026;Orion GmbH;RE-42;1.200,00 €
;16.11.2026;Stadtwerke;ER-771;125,40 €
;27.11.2026;Stationery;ER-772;46,12 €
;;;;
;;;;1.371,52 €`],
['date once for each day',
  '6 rows, 1325.28, 2026-11-02 to 2026-11-27; date: Date; amount: Amount; reference: Ref; text: Payee', `Date,Payee,Ref,Amount
02/11/2026,Orion Ltd,INV-42,"1,200.00"
,Star Ltd,INV-43,300.00
,Moon Ltd,INV-44,15.00
16/11/2026,City Power,B-771,-125.40
,City Water,B-772,-18.20
27/11/2026,Stationery,B-773,-46.12`],
['subtotals by supplier',
  '4 rows, 1556.12, 2026-11-02 to 2026-11-28; date: Date; amount: Amount; reference: Invoice; text: ', `Supplier,Date,Invoice,Amount
Orion Ltd,,,
,02/11/2026,INV-42,"1,200.00"
,05/11/2026,INV-43,300.00
Subtotal Orion Ltd,,,"1,500.00"
Stationery,,,
,27/11/2026,INV-88,46.12
,28/11/2026,INV-89,10.00
Subtotal Stationery,,,56.12
Grand total,,,"1,556.12"`],
['subtotals without words',
  '4 rows, 1556.12, 2026-11-02 to 2026-11-28; date: Date; amount: Amount; text: Payee', `Date,Payee,Amount
02/11/2026,Orion Ltd,"1,200.00"
05/11/2026,Star Ltd,300.00
,,"1,500.00"
27/11/2026,Stationery,46.12
28/11/2026,Paper Ltd,10.00
,,56.12
,,"1,556.12"`],
['brackets for minus',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; amount: Amount USD; text: Description', `Date,Description,Amount USD
11/02/2026,Client A,"1,200.00"
11/16/2026,City Power,(125.40)
11/27/2026,Stationery,(46.12)
,Net movement,"1,028.48"`],
['balance with cr and dr',
  '3 rows, 374.60, 2026-11-02 to 2026-11-27; date: Date; debit: Withdrawal; credit: Deposit; balance: Balance; text: Particulars', `Date,Particulars,Withdrawal,Deposit,Balance
01-11-2026,B/F,,,500.00 Dr
02-11-2026,NEFT Orion INV 42,,"1,200.00",700.00 Cr
16-11-2026,City Power,125.40,,574.60 Cr
27-11-2026,Stationery,700.00,,125.40 Dr`],
['amounts with dr and cr inside',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; amount: Amount; balance: Balance; text: Narration', `Date,Narration,Amount,Balance
02-11-2026,NEFT Orion INV 42,"1,200.00 Cr","1,200.00 Cr"
16-11-2026,City Power,125.40 Dr,"1,074.60 Cr"
27-11-2026,Stationery,46.12 Dr,"1,028.48 Cr"`],
['reversals keep their side',
  '5 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Datum; amount: Betrag; direction: S/H; reference: Beleg; text: Text', `Datum;Beleg;Text;S/H;Betrag
02.11.2026;42;Kunde A;H;1.200,00
05.11.2026;43;Kunde B;H;300,00
06.11.2026;43;Storno Kunde B;H;-300,00
16.11.2026;77;Stadtwerke;S;125,40
27.11.2026;78;Stationery;S;46,12`],
['numbers before the amounts',
  '3 rows, 1380.00, 2026-11-02 to 2026-11-27; date: Date; amount: Total; reference: Invoice No; text: Customer', `Row,Account,Date,Invoice No,Customer No,Customer,Net,Tax,Total,Paid
1,1200,2026-11-02,10042,501,Orion Ltd,1000,200,1200,yes
2,1200,2026-11-16,10043,502,Star Ltd,100,20,120,no
3,1200,2026-11-27,10044,503,Moon Ltd,50,10,60,no`],
['whole numbers only',
  '3 rows, 1371.00, 2026-11-02 to 2026-11-27; date: Date; amount: Amount; reference: Cheque; text: Payee', `Date;Payee;Cheque;Amount
2026-11-02;Orion;1001;1200
2026-11-16;City Power;1002;125
2026-11-27;Stationery;1003;46`],
['snake case from a database',
  '2 rows, 1246.12, 2026-11-02 to 2026-11-27; date: created_at; currency: currency_code; amount: amount; status: payment_status; reference: invoice_number; text: customer_name', `id,created_at,account_id,customer_name,invoice_number,amount_cents,amount,currency_code,payment_status
1,2026-11-02T10:12:31Z,77,Orion Ltd,INV-42,120000,1200.00,EUR,succeeded
2,2026-11-16T11:00:00Z,77,Star Ltd,INV-43,8000,80.00,EUR,failed
3,2026-11-27T12:00:00Z,77,Moon Ltd,INV-44,4612,46.12,EUR,succeeded`],
['pascal case from a program',
  '3 rows, 1380.00, 2026-11-02 to 2026-11-27; date: PostingDate; currency: DocCurrency; amount: DocTotal; reference: NumAtCard; text: CardName', `DocEntry,PostingDate,DueDate,CardName,NumAtCard,DocTotal,VatSum,DocCurrency
101,2026-11-02,2026-12-02,Orion Ltd,INV-42,1200.00,200.00,EUR
102,2026-11-16,2026-12-16,Star Ltd,INV-43,120.00,20.00,EUR
103,2026-11-27,2026-12-27,Moon Ltd,INV-44,60.00,10.00,EUR`],
['all capitals',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: DATE; debit: DEBIT EUR; credit: CREDIT EUR; balance: BALANCE EUR; reference: REF NO; text: DESCRIPTION', `DATE,DESCRIPTION,REF NO,DEBIT EUR,CREDIT EUR,BALANCE EUR
02 NOV 2026,ORION LTD,42,,1200.00,1200.00
16 NOV 2026,CITY POWER,77,125.40,,1074.60
27 NOV 2026,STATIONERY,78,46.12,,1028.48`],
['two currencies with a balance each',
  '5 rows, 1508.48, 2026-11-02 to 2026-11-27; date: Date; currency: Currency; amount: Amount; balance: Balance; text: Description', `Date,Description,Amount,Currency,Balance
2026-11-02,Orion,1200.00,EUR,1200.00
2026-11-03,Smith,500.00,USD,500.00
2026-11-16,Power,-125.40,EUR,1074.60
2026-11-20,Hosting,-20.00,USD,480.00
2026-11-27,Stationery,-46.12,EUR,1028.48`],
['Türkiye, customer account with a balance brought forward',
  '3 rows, -253.88, 2026-11-02 to 2026-11-27; date: TARİH; debit: ALACAK; credit: BORÇ; balance: BAKİYE; direction: B/A; reference: EVRAK NO; text: AÇIKLAMA', `CARİ HESAP EKSTRESİ
Cari Kodu;120.01.001
Cari Adı;ORION LTD ŞTİ

TARİH;EVRAK NO;AÇIKLAMA;BORÇ;ALACAK;BAKİYE;B/A
01.11.2026;;DEVREDEN BAKİYE;500,00;;500,00;B
02.11.2026;FTR42;SATIŞ FATURASI;1.200,00;;1.700,00;B
16.11.2026;TAH7;TAHSİLAT;;1.500,00;200,00;B
27.11.2026;FTR43;SATIŞ FATURASI;46,12;;246,12;B
;;GENEL TOPLAM;1.746,12;1.500,00;246,12;B`],
['amounts in one column and a sign in another',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; amount: Amount; direction: +/-; text: Text', `Date,+/-,Amount,Text
2026-11-02,+,1200.00,Orion
2026-11-16,-,125.40,Power
2026-11-27,-,46.12,Stationery`],
['dates without a format',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; amount: Amount; reference: Reference; text: Payee', `Date;Payee;Reference;Amount
46328;Orion;INV-42;1200,00
46342;City Power;B-771;-125,40
46353;Stationery;B-772;-46,12`],
['Germany, days without a year under a line that names it',
  '3 rows, -1028.48, 2026-11-02 to 2027-01-05; date: Belegdatum; currency: WKZ Umsatz; amount: Umsatz (ohne Soll/Haben-Kz); direction: Soll/Haben-Kennzeichen; reference: Belegfeld 1; text: Buchungstext', `"EXTF";700;21;"Buchungsstapel";13;20261201083000000;;"RE";"";"";1001;10042;20260701;4;20261101;20270228;"Bank";"";1;0;0;"EUR";;"";;;"03";;;"";""
Umsatz (ohne Soll/Haben-Kz);Soll/Haben-Kennzeichen;WKZ Umsatz;Kurs;Basis-Umsatz;WKZ Basis-Umsatz;Konto;Gegenkonto (ohne BU-Schlüssel);BU-Schlüssel;Belegdatum;Belegfeld 1;Belegfeld 2;Skonto;Buchungstext
1200,00;"S";"EUR";;;"";1800;10042;"";0211;"RE-0042";"";;"Kunde A"
125,40;"H";"EUR";;;"";1800;70001;"";1611;"ER-771";"";;"Stadtwerke"
46,12;"H";"EUR";;;"";1800;70002;"";501;"ER-772";"";;"Stationery"`, 'latin1'],
['Türkiye, ledger with two rows of headings and each date once',
  '4 rows, 1328.48, 2026-11-02 to 2026-11-16; date: Tarih; debit: Alacak; credit: Borç; balance: Bakiye; direction: B/A; reference: Evrak No; text: Açıklama', `102 BANKALAR
102.01 BANKA HESABI
Tarih;Fiş No;Evrak No;Açıklama;Tutar;;Bakiye;B/A
;;;;Borç;Alacak;;
01.11.2026;;;DEVREDEN BAKİYE;;;500,00;B
02.11.2026;00012;FTR42;ORION LTD TAHSILAT;1.200,00;0,00;1.700,00;B
;00015;E771;ELEKTRIK;0,00;125,40;1.574,60;B
;00016;E772;KIRTASIYE;0,00;46,12;1.528,48;B
16.11.2026;00019;FTR43;STAR AS TAHSILAT;300,00;0,00;1.828,48;B
TOPLAM;;;;1.500,00;171,52;1.828,48;B`],
['Taiwan, years of the republic',
  '3 rows, 29500.00, 2026-11-02 to 2026-11-27; date: 交易日期; debit: 支出金額; credit: 存入金額; balance: 帳戶餘額; text: 摘要 + 備註', `帳號,0123456789012
查詢期間,115/11/01-115/11/30
交易日期,交易時間,摘要,支出金額,存入金額,帳戶餘額,備註
115/11/02,10:12:31,薪資,,"45,000","52,300",甲公司
115/11/16,14:05:11,提款,"3,000",,"49,300",
115/11/27,09:00:00,轉帳,"12,500",,"36,800",房租`],
['Hong Kong, headings in two languages',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: 日期 Date; debit: 提取 Withdrawal; credit: 存入 Deposit; balance: 結餘 Balance; text: 交易詳情 Transaction Details', `日期 Date,交易詳情 Transaction Details,存入 Deposit,提取 Withdrawal,結餘 Balance
02/11/2026,TRANSFER FROM ORION LTD,"1,200.00",,"1,700.00"
16/11/2026,AUTOPAY ELECTRICITY,,125.40,"1,574.60"
27/11/2026,CARD 5521 STATIONERY,,46.12,"1,528.48"`],
['Iran, solar calendar',
  '3 rows, 10284800.00, 2026-11-02 to 2026-11-27; date: تاریخ; debit: برداشت; credit: واریز; balance: مانده; text: شرح', `ردیف,تاریخ,ساعت,شرح,واریز,برداشت,مانده
1,1405/08/11,10:12,واریز از شرکت اوریون,"12,000,000",0,"17,000,000"
2,1405/08/25,11:05,قبض برق,0,"1,254,000","15,746,000"
3,1405/09/06,12:30,خرید لوازم,0,"461,200","15,284,800"`],
['Saudi Arabia',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: التاريخ; debit: مدين; credit: دائن; balance: الرصيد; text: الوصف', `التاريخ,الوصف,مدين,دائن,الرصيد
02/11/2026,تحويل وارد من شركة اوريون,,"1,200.00","1,700.00"
16/11/2026,فاتورة كهرباء,125.40,,"1,574.60"
27/11/2026,قرطاسية,46.12,,"1,528.48"`],
['Egypt',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Transaction Date; valueDate: Value Date; debit: Debit Amount; credit: Credit Amount; balance: Balance; text: Transaction Description', `Account Number,1234567890
Currency,EGP
Transaction Date,Value Date,Transaction Description,Debit Amount,Credit Amount,Balance
02-Nov-2026,02-Nov-2026,INWARD TRANSFER ORION LTD,,"1,200.00","1,700.00 CR"
16-Nov-2026,16-Nov-2026,ELECTRICITY BILL,125.40,,"1,574.60 CR"
27-Nov-2026,27-Nov-2026,POS STATIONERY,46.12,,"1,528.48 CR"`],
['Romania',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Data tranzactiei; debit: Debit; credit: Credit; balance: Sold contabil; reference: Referinta tranzactiei; text: Descriere', `Data tranzactiei;Data valutei;Descriere;Referinta tranzactiei;Debit;Credit;Sold contabil
02.11.2026;02.11.2026;Incasare ORION SRL;TRF0012;;1.200,00;1.700,00
16.11.2026;16.11.2026;Plata energie electrica;TRF0044;-125,40;;1.574,60
27.11.2026;27.11.2026;Cumparare POS PAPETARIE;TRF0071;-46,12;;1.528,48`],
['Bulgaria',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Дата; valueDate: Вальор; debit: Дебит; credit: Кредит; balance: Салдо; reference: Референция; text: Основание + Контрагент', `Дата;Вальор;Основание;Контрагент;Дебит;Кредит;Салдо;Референция
02.11.2026;02.11.2026;Получен превод;ОРИОН ООД;;1 200.00;1 700.00;FT26306A
16.11.2026;16.11.2026;Електроенергия;ЕЛЕКТРО АД;125.40;;1 574.60;FT26320B
27.11.2026;27.11.2026;Канцеларски материали;КНИГА ЕООД;46.12;;1 528.48;FT26331C`],
['Croatia',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Datum izvršenja; valueDate: Datum valute; debit: Isplata; credit: Uplata; balance: Stanje; reference: Poziv na broj; text: Opis plaćanja + Platitelj/Primatelj', `Datum izvršenja;Datum valute;Opis plaćanja;Platitelj/Primatelj;Poziv na broj;Isplata;Uplata;Stanje
02.11.2026.;02.11.2026.;Uplata po računu 42;ORION D.O.O.;HR00 42-2026;;1.200,00;1.700,00
16.11.2026.;16.11.2026.;Električna energija;ELEKTRA;HR01 1234-5678;125,40;;1.574,60
27.11.2026.;27.11.2026.;Uredski materijal;PAPIR D.O.O.;;46,12;;1.528,48`],
['Slovenia',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Datum knjiženja; valueDate: Datum valute; currency: Valuta; debit: Breme; credit: Dobro; balance: Stanje; reference: Referenca; text: Naziv prejemnika/plačnika + Namen', `"Datum valute";"Datum knjiženja";"Naziv prejemnika/plačnika";"Namen";"Breme";"Dobro";"Valuta";"Stanje";"Referenca"
02.11.2026;02.11.2026;ORION D.O.O.;Plačilo računa 42;;1.200,00;EUR;1.700,00;SI00 42
16.11.2026;16.11.2026;ELEKTRO D.D.;Elektrika oktober;125,40;;EUR;1.574,60;SI12 1234567
27.11.2026;27.11.2026;PAPIR D.O.O.;Pisarniški material;46,12;;EUR;1.528,48;`],
['Slovakia',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Dátum zaúčtovania; valueDate: Dátum splatnosti; currency: Mena; amount: Suma; balance: Zostatok; reference: Variabilný symbol; text: Názov protistrany + Správa pre prijímateľa', `Dátum splatnosti;Dátum zaúčtovania;Suma;Mena;Typ;Protiúčet;Názov protistrany;Variabilný symbol;Správa pre prijímateľa;Zostatok
02.11.2026;02.11.2026;1200,00;EUR;Kredit;SK1200000000001234567890;ORION S.R.O.;42;Faktúra 42;1700,00
16.11.2026;16.11.2026;-125,40;EUR;Debet;SK3400000000009876543210;ELEKTRINA A.S.;1234567;Október;1574,60
27.11.2026;27.11.2026;-46,12;EUR;Debet;;PAPIER S.R.O.;;Kancelárske potreby;1528,48`],
['Switzerland, facts above the table',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Buchungsdatum; valueDate: Valutadatum; currency: Währung; debit: Belastung; credit: Gutschrift; balance: Saldo; reference: Transaktions-Nr.; text: Beschreibung1 + Beschreibung2', `Kontonummer:;0234 00123456.40;
IBAN:;CH00 0000 0000 0000 0000 0;
Von:;2026-11-01;
Bis:;2026-11-30;
Anfangssaldo:;500.00;
Schlusssaldo:;1528.48;
Bewertet in:;CHF;
Anzahl Transaktionen in diesem Zeitraum:;3;

Abschlussdatum;Abschlusszeit;Buchungsdatum;Valutadatum;Währung;Belastung;Gutschrift;Einzelbetrag;Saldo;Transaktions-Nr.;Beschreibung1;Beschreibung2;Beschreibung3;Fussnoten;
2026-11-27;;2026-11-27;2026-11-27;CHF;-46.12;;;1528.48;9932331TI001;"PAPETERIE ZUERICH";"Zahlung Debitkarte";;;
2026-11-16;;2026-11-16;2026-11-16;CHF;-125.40;;;1574.60;9932320TI002;"Elektrizitaetswerk";"e-banking-Auftrag";;;
2026-11-02;;2026-11-02;2026-11-02;CHF;;1200.00;;1700.00;9932306TI003;"ORION AG";"Gutschrift";;;`],
['Switzerland, postal bank',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Datum; valueDate: Valuta; debit: Lastschrift in CHF; credit: Gutschrift in CHF; balance: Saldo in CHF; text: Avisierungstext', `Buchungsart:;Alle Buchungen
Konto:;CH00 0000 0000 0000 0000 0
Währung:;CHF

Datum;Avisierungstext;Gutschrift in CHF;Lastschrift in CHF;Valuta;Saldo in CHF
27.11.2026;KAUF/DIENSTLEISTUNG PAPETERIE;;-46.12;27.11.2026;1528.48
16.11.2026;LASTSCHRIFT ELEKTRIZITAETSWERK;;-125.40;16.11.2026;
02.11.2026;GUTSCHRIFT ORION AG RECHNUNG 42;1200.00;;02.11.2026;1700.00`],
['Austria, without headings',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: column 1; currency: column 5; amount: column 4; text: column 2', `02.11.2026;"ORION GMBH Rechnung 42";02.11.2026;1.200,00;EUR;02.11.2026 08:12:31:123
16.11.2026;"STROM AG Abbuchung";16.11.2026;-125,40;EUR;16.11.2026 03:01:11:456
27.11.2026;"PAPIER WIEN K1 27.11. 10:12";27.11.2026;-46,12;EUR;27.11.2026 22:10:01:789`],
['Ireland, balance only once a day',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Posted Transactions Date; currency: Posted Currency; debit: Debit Amount; credit: Credit Amount; balance: Balance; text: Description1 + Description2', `Posted Account, Posted Transactions Date, Description1, Description2, Description3, Debit Amount, Credit Amount,Balance,Posted Currency,Transaction Type,Local Currency Amount,Local Currency
"12345678","02/11/2026","ORION LTD","INV 42","",,"1,200.00","1,700.00",EUR,"Credit"," 1,200.00",EUR
"12345678","16/11/2026","CITY POWER","","","125.40",,,EUR,"Debit"," 125.40",EUR
"12345678","27/11/2026","VDC-STATIONERY","","","46.12",,"1,528.48",EUR,"Debit"," 46.12",EUR`],
['Mexico',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Fecha de Operación; debit: Retiros; credit: Depósitos; balance: Saldo; reference: Referencia; text: Descripción', `Fecha de Operación,Fecha de Liquidación,Cod. Transac,Descripción,Referencia,Depósitos,Retiros,Saldo
02/NOV/2026,02/NOV/2026,T20,SPEI RECIBIDO ORION SA DE CV,0042011,"$1,200.00",,"$1,700.00"
16/NOV/2026,16/NOV/2026,N06,PAGO LUZ,0098123,,"$125.40","$1,574.60"
27/NOV/2026,27/NOV/2026,A15,PAPELERIA CENTRO,0091122,,"$46.12","$1,528.48"`],
['Argentina',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Fecha; debit: Débitos; credit: Créditos; balance: Saldo; text: Descripción + Leyendas Adicionales', `Fecha;Descripción;Origen;Débitos;Créditos;Leyendas Adicionales;Saldo
27/11/2026;COMPRA DEBITO;LIBRERIA;46,12;0,00;;1.528,48
16/11/2026;DEBITO AUTOMATICO DE SERVICIO;ELECTRICIDAD;125,40;0,00;;1.574,60
02/11/2026;TRANSFERENCIA RECIBIDA;ORION SRL;0,00;1.200,00;CUIT 30-12345678-9;1.700,00`],
['Colombia',
  '3 rows, 1028480.00, 2026-11-02 to 2026-11-27; date: FECHA; amount: VALOR; balance: SALDO; reference: DCTO.; text: DESCRIPCIÓN', `FECHA,DESCRIPCIÓN,SUCURSAL,DCTO.,VALOR,SALDO
2026/11/02,CONSIGNACION ORION SAS,CENTRO,42,"1,200,000.00","1,700,000.00"
2026/11/16,PAGO PSE ENERGIA,,,"-125,400.00","1,574,600.00"
2026/11/27,COMPRA EN PAPELERIA,,,"-46,120.00","1,528,480.00"`],
['Chile, whole numbers',
  '3 rows, 1028480.00, 2026-11-02 to 2026-11-27; date: Fecha; debit: Cargos (CLP); credit: Abonos (CLP); balance: Saldo (CLP); text: Descripción', `Cartola Cuenta Corriente
Cuenta: 00-123-45678-09
Fecha;Descripción;Canal o Sucursal;Cargos (CLP);Abonos (CLP);Saldo (CLP)
02/11/2026;Transferencia de Orion SpA;Internet;;1.200.000;1.700.000
16/11/2026;Pago cuenta luz;Internet;125.400;;1.574.600
27/11/2026;Compra libreria;Oficina Central;46.120;;1.528.480`],
['Peru',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Fecha; amount: Monto; balance: Saldo; reference: Operación - Número; text: Descripción operación', `Fecha,Fecha valuta,Descripción operación,Monto,Saldo,Sucursal - agencia,Operación - Número,Operación - Hora,Usuario,UTC,Referencia2
02/11/2026,,TRANSF.BCO.ORION SAC,"1,200.00","1,700.00",111-038,00912345,10:12:31,TNP0A4,4401,
16/11/2026,,PAGO SERVICIO LUZ,-125.40,"1,574.60",111-008,00923456,14:05:11,SNTPEA,4401,
27/11/2026,,COMPRA LIBRERIA,-46.12,"1,528.48",111-008,00934567,09:00:00,SNTPEA,4401,`],
['Malaysia, sign after the amount',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Entry Date; valueDate: Value Date; amount: Transaction Amount; balance: Statement Balance; text: Transaction Description', `Entry Date,Value Date,Transaction Description,Transaction Amount,Statement Balance
02/11/26,02/11/26,IBK FUND TFR FR A/C ORION SDN BHD,"1,200.00+","1,700.00"
16/11/26,16/11/26,FPX PAYMENT UTILITIES,125.40-,"1,574.60"
27/11/26,27/11/26,SALE DEBIT STATIONERY,46.12-,"1,528.48"`],
['Malaysia, in Malay',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Tarikh Transaksi; debit: Debit (RM); credit: Kredit (RM); balance: Baki (RM); reference: Rujukan; text: Keterangan', `Tarikh Transaksi,Keterangan,Rujukan,Debit (RM),Kredit (RM),Baki (RM)
02/11/2026,Pindahan dari Orion Sdn Bhd,REF0042,,"1,200.00","1,700.00"
16/11/2026,Bil elektrik,REF0098,125.40,,"1,574.60"
27/11/2026,Alat tulis,REF0101,46.12,,"1,528.48"`],
['Philippines',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Posting Date; debit: Debit; credit: Credit; balance: Running Balance; reference: Check No.; text: Description', `Posting Date,Branch,Description,Check No.,Debit,Credit,Running Balance
11/02/2026,0123 MAKATI,INWARD REMITTANCE ORION INC,,,"1,200.00","1,700.00"
11/16/2026,0000 ONLINE,BILLS PAYMENT ELECTRIC,,125.40,,"1,574.60"
11/27/2026,0123 MAKATI,ENCASHED CHECK,0001187,46.12,,"1,528.48"`],
['Pakistan, a dash for nothing',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; debit: Withdrawal; credit: Deposit; balance: Balance; text: Particulars', `Date,Particulars,Instrument No.,Withdrawal,Deposit,Balance
02-Nov-26,IBFT FROM ORION PVT LTD,-,-,"1,200.00","1,700.00"
16-Nov-26,UTILITY BILL PAYMENT,-,125.40,-,"1,574.60"
27-Nov-26,CHQ PAID,10442233,46.12,-,"1,528.48"`],
['Bangladesh',
  '3 rows, 102848.00, 2026-11-02 to 2026-11-27; date: Tran Date; debit: Withdraw (BDT); credit: Deposit (BDT); balance: Balance (BDT); reference: Cheque/Ref No; text: Particulars', `Tran Date,Particulars,Cheque/Ref No,Withdraw (BDT),Deposit (BDT),Balance (BDT)
02/11/2026,BEFTN FROM ORION LTD,,,"1,20,000.00","1,70,000.00"
16/11/2026,ELECTRICITY BILL,,"12,540.00",,"1,57,460.00"
27/11/2026,CASH CHEQUE,SB1234567,"4,612.00",,"1,52,848.00"`],
['Kenya, mobile money',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Completion Time; debit: Withdrawn; credit: Paid In; balance: Balance; status: Transaction Status; reference: Receipt No.; text: Details', `Receipt No.,Completion Time,Details,Transaction Status,Paid In,Withdrawn,Balance
SKR7A1B2C3,2026-11-27 10:12:31,Pay Bill to 100200 - STATIONERY,Completed,,-46.12,"1,528.48"
SKG1A1B2C4,2026-11-16 14:05:11,Pay Bill to 100300 - POWER Acc. 1234567,Completed,,-125.40,"1,574.60"
SK21A1B2C5,2026-11-02 09:00:00,Funds received from ORION LTD,Completed,"1,200.00",,"1,700.00"`],
['Morocco',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date opération; valueDate: Date valeur; debit: Débit (MAD); credit: Crédit (MAD); balance: Solde (MAD); reference: Référence; text: Libellé de l\'opération', `Date opération;Date valeur;Libellé de l'opération;Référence;Débit (MAD);Crédit (MAD);Solde (MAD)
02/11/2026;03/11/2026;VIREMENT RECU ORION SARL;VIR0042;;1 200,00;1 700,00
16/11/2026;16/11/2026;PRELEVEMENT ELECTRICITE;PRL0098;125,40;;1 574,60
27/11/2026;26/11/2026;PAIEMENT CARTE PAPETERIE;;46,12;;1 528,48`],
['Tunisia, three decimals',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; debit: Débit; credit: Crédit; balance: Solde TND; text: Libellé', `Date;Libellé;Débit;Crédit;Solde TND
02/11/2026;Virement Orion;;1 200,000;1 700,000
16/11/2026;Electricité;125,400;;1 574,600
27/11/2026;Papeterie;46,120;;1 528,480`],
['Kuwait, three decimals',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Date; debit: Debit KWD; credit: Credit KWD; balance: Balance KWD; text: Description', `Date,Description,Debit KWD,Credit KWD,Balance KWD
02/11/2026,TRANSFER FROM ORION CO,,"1,200.000","1,700.000"
16/11/2026,ELECTRICITY,125.400,,"1,574.600"
27/11/2026,STATIONERY,46.120,,"1,528.480"`],
['Estonia',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Kuupäev; currency: Valuuta; amount: Summa; reference: Dokumendi number; text: Saaja/maksja nimi + Selgitus', `"Kliendi konto";"Dokumendi number";"Kuupäev";"Saaja/maksja konto";"Saaja/maksja nimi";"Saaja panga kood";"Tühi";"Deebet/Kreedit (D/C)";"Summa";"Viitenumber";"Arhiveerimistunnus";"Selgitus";"Teenustasu";"Valuuta";"Isikukood või registrikood"
"EE001234567890123456";"42";"2026-11-02";"EE119876543210987654";"ORION OÜ";"BANKEE2X";"";"C";"1200,00";"";"2026110200012345";"Arve 42";"0,00";"EUR";"12345678"
"EE001234567890123456";"43";"2026-11-16";"EE221111222233334444";"ELEKTER AS";"";"";"D";"-125,40";"1234567";"2026111600012346";"Elekter oktoober";"0,00";"EUR";""
"EE001234567890123456";"44";"2026-11-27";"";"PABER OÜ";"";"";"D";"-46,12";"";"2026112700012347";"Kontorikaup";"0,00";"EUR";""`],
['Latvia, balances and turnover among the rows',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Datums; currency: Valūta; amount: Summa; direction: Debets/Kredīts; reference: Dokumenta numurs; text: Saņēmējs/Maksātājs + Informācija saņēmējam', `"Klienta konts";"Ieraksta tips";"Datums";"Saņēmējs/Maksātājs";"Informācija saņēmējam";"Summa";"Valūta";"Debets/Kredīts";"Arhīva kods";"Maksājuma veids";"Refernces numurs";"Dokumenta numurs"
"LV00BANK0123456789012";"10";"01.11.2026";"";"Sākuma atlikums";"500,00";"EUR";"K";"";"AS";"";""
"LV00BANK0123456789012";"20";"02.11.2026";"ORION SIA";"Rēķins 42";"1200,00";"EUR";"K";"2026110200012345";"MEM";"";"42"
"LV00BANK0123456789012";"20";"16.11.2026";"ELEKTRĪBA AS";"Oktobra rēķins";"125,40";"EUR";"D";"2026111600012346";"MEM";"";"43"
"LV00BANK0123456789012";"20";"27.11.2026";"PAPĪRS SIA";"Kancelejas preces";"46,12";"EUR";"D";"2026112700012347";"CTX";"";""
"LV00BANK0123456789012";"82";"30.11.2026";"";"Apgrozījums";"171,52";"EUR";"D";"";"K2";"";""
"LV00BANK0123456789012";"82";"30.11.2026";"";"Apgrozījums";"1200,00";"EUR";"K";"";"K2";"";""
"LV00BANK0123456789012";"86";"30.11.2026";"";"Beigu atlikums";"1528,48";"EUR";"K";"";"LS";"";""`],
['Lithuania',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Data; currency: Valiuta; amount: Suma; direction: D/K; reference: Dok. Nr.; text: Gavėjas + Paaiškinimai', `"Sąskaitos Nr.";"";"Data";"Gavėjas";"Paaiškinimai";"Suma";"Valiuta";"D/K";"Įrašo Nr.";"Kodas";"Įmokos kodas";"Dok. Nr."
"LT001234567890123456";"20";"2026-11-02";"ORION UAB";"Sąskaita 42";"1200.00";"EUR";"K";"2026110200012345";"MK";"";"42"
"LT001234567890123456";"20";"2026-11-16";"ELEKTRA AB";"Spalis";"125.40";"EUR";"D";"2026111600012346";"MK";"1234567";"43"
"LT001234567890123456";"20";"2026-11-27";"POPIERIUS UAB";"Kanceliarinės prekės";"46.12";"EUR";"D";"2026112700012347";"K";"";""`],
['Iceland, whole numbers',
  '3 rows, 1028480.00, 2026-11-02 to 2026-11-27; date: Dagsetning; valueDate: Vaxtadagur; amount: Upphæð; balance: Staða; reference: Tilvísun; text: Skýring', `Dagsetning;Vaxtadagur;Upphæð;Staða;Tilvísun;Skýring;Nafn viðtakanda eða greiðanda
02.11.2026;02.11.2026;1.200.000;1.700.000;42;Millifærsla;ORION EHF
16.11.2026;16.11.2026;-125.400;1.574.600;;Rafmagn;ORKA HF
27.11.2026;27.11.2026;-46.120;1.528.480;;Ritföng;PAPPIR EHF`],
['Kazakhstan, a sign apart from the amount',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Дата; amount: Сумма; text: Детали', `Дата;Сумма;Операция;Детали
27.11.26;- 46,12 ₸;Покупка;Канцтовары
16.11.26;- 125,40 ₸;Платеж;Электроэнергия
02.11.26;+ 1 200,00 ₸;Пополнение;ТОО Орион`],
['Georgia',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: თარიღი; debit: გასული თანხა; credit: შემოსული თანხა; balance: ნაშთი; text: დანიშნულება', `თარიღი,დანიშნულება,გასული თანხა,შემოსული თანხა,ნაშთი
02/11/2026,ჩარიცხვა ORION LTD,,1200.00,1700.00
16/11/2026,ელექტროენერგია,125.40,,1574.60
27/11/2026,საკანცელარიო,46.12,,1528.48`],
['Azerbaijan',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Tarix; debit: Məxaric; credit: Mədaxil; balance: Qalıq; text: Təyinat', `Tarix,Təyinat,Mədaxil,Məxaric,Qalıq
02.11.2026,ORION MMC köçürmə,1200.00,,1700.00
16.11.2026,Elektrik enerjisi,,125.40,1574.60
27.11.2026,Dəftərxana,,46.12,1528.48`],
['Costa Rica, camel case and a total',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: fechaMovimiento; debit: debito; credit: credito; reference: numeroDocumento; text: descripcion', `oficina;fechaMovimiento;numeroDocumento;debito;credito;descripcion;
000;02/11/2026;42113355;;1200.00;SINPE ORION SA;
000;16/11/2026;42113399;125.40;;PAGO ELECTRICIDAD;
075;27/11/2026;42118811;46.12;;COMPRA LIBRERIA;
;;;171.52;1200.00;TOTAL;`],
['Ecuador, C and D in a column',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: Fecha; amount: Monto; balance: Saldo; direction: Tipo; reference: Documento; text: Concepto', `Fecha,Concepto,Tipo,Documento,Oficina,Monto,Saldo
02/11/2026,TRANSFERENCIA ORION CIA,C,42001122,MATRIZ,1200.00,1700.00
16/11/2026,PAGO LUZ,D,42001188,INTERNET,125.40,1574.60
27/11/2026,COMPRA PAPELERIA,D,42002211,NORTE,46.12,1528.48`],
['Mongolia, a balance before and after each row',
  '3 rows, 1028480.00, 2026-11-02 to 2026-11-27; date: Гүйлгээний огноо; debit: Дебит гүйлгээ; credit: Кредит гүйлгээ; balance: Эцсийн үлдэгдэл; text: Гүйлгээний утга', `Гүйлгээний огноо,Салбар,Эхний үлдэгдэл,Дебит гүйлгээ,Кредит гүйлгээ,Эцсийн үлдэгдэл,Гүйлгээний утга,Харьцсан данс
2026/11/02 10:12,5001,"500,000.00",0.00,"1,200,000.00","1,700,000.00",ORION XXK,1234567890
2026/11/16 14:05,5001,"1,700,000.00","-125,400.00",0.00,"1,574,600.00",цахилгаан,
2026/11/27 09:00,5001,"1,574,600.00","-46,120.00",0.00,"1,528,480.00",бичиг хэрэг,`],
['Thailand, Buddhist years',
  '3 rows, 1028.48, 2026-11-02 to 2026-11-27; date: วันที่; debit: ถอน; credit: ฝาก; balance: คงเหลือ; text: รายการ', `วันที่,รายการ,ถอน,ฝาก,คงเหลือ
02/11/69,รับโอนจาก ORION CO,,"1,200.00","1,700.00"
16/11/69,ค่าไฟฟ้า,125.40,,"1,574.60"
27/11/69,เครื่องเขียน,46.12,,"1,528.48"`],
['Japan, years of the era',
  '3 rows, 102848.00, 2026-11-02 to 2026-11-27; date: 年月日; debit: お引出し; credit: お預入れ; balance: 残高; text: お取り扱い内容', `年月日,お引出し,お預入れ,お取り扱い内容,残高
R8.11.2,,"120,000",振込 オリオン(カ,"170,000"
R8.11.16,"12,540",,電気料,"157,460"
R8.11.27,"4,612",,カード 文具店,"152,848"`],
['South Korea, short year first',
  '4 rows, 263520.00, 2026-11-02 to 2026-11-27; date: 이용일자; amount: 이용금액; reference: 승인번호; text: 가맹점명', `이용일자,가맹점명,이용금액,승인번호
26.11.27,문구점,"46,120",30112233
26.11.16,전기요금,"125,400",30098877
26.11.09,주유소,"60,000",30095511
26.11.02,식당,"32,000",30090011`],
]
