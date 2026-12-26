export const CAMT = `<?xml version="1.0"?><Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.08"><BkToCstmrStmt><GrpHdr/><Stmt>
<Id>1</Id><Acct><Id><IBAN>DE02120300000000202051</IBAN></Id><Ccy>EUR</Ccy></Acct>
<Bal><Tp><CdOrPrtry><Cd>OPBD</Cd></CdOrPrtry></Tp><Amt Ccy="EUR">1000.00</Amt><CdtDbtInd>CRDT</CdtDbtInd><Dt><Dt>2026-12-01</Dt></Dt></Bal>
<Bal><Tp><CdOrPrtry><Cd>CLBD</Cd></CdOrPrtry></Tp><Amt Ccy="EUR">1450.50</Amt><CdtDbtInd>CRDT</CdtDbtInd><Dt><Dt>2026-12-02</Dt></Dt></Bal>
<Ntry><Amt Ccy="EUR">500.50</Amt><CdtDbtInd>CRDT</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts><BookgDt><Dt>2026-12-02</Dt></BookgDt><ValDt><Dt>2026-12-01</Dt></ValDt><AcctSvcrRef>B1</AcctSvcrRef>
<NtryDtls><TxDtls><Refs><EndToEndId>INV-1001</EndToEndId></Refs><RltdPties><Dbtr><Pty><Nm>Nord &amp; Süd GmbH</Nm></Pty></Dbtr></RltdPties><RmtInf><Ustrd>Invoice 1001</Ustrd></RmtInf></TxDtls>
<TxDtls><Refs><EndToEndId>NOTPROVIDED</EndToEndId></Refs><RmtInf><Ustrd>Invoice 1002</Ustrd></RmtInf></TxDtls></NtryDtls></Ntry>
<Ntry><Amt Ccy="EUR">50.00</Amt><CdtDbtInd>DBIT</CdtDbtInd><Sts>BOOK</Sts><BookgDt><DtTm>2026-12-02T10:00:00</DtTm></BookgDt><AcctSvcrRef>B2</AcctSvcrRef><AddtlNtryInf>Fee</AddtlNtryInf></Ntry>
<Ntry><Amt Ccy="EUR">9.00</Amt><CdtDbtInd>DBIT</CdtDbtInd><Sts>PDNG</Sts></Ntry>
</Stmt></BkToCstmrStmt></Document>`

export const MT940 = `{1:F01BANKDEFFXXXX0000000000}{2:I940BANKDEFFXXXXN}{4:\r
:20:STARTUMS\r
:25:12030000/0000202051\r
:28C:00012/001\r
:60F:C261230EUR1000,00\r
:61:2612310102C500,50NTRFINV-1001//B1\r
/EXTRA/\r
:86:166?00GUTSCHRIFT?20EREF+INV-1001?21SVWZ+Rechnung 10?2201 Dezember?32NORD UND SUED GM?33BH\r
:61:261231D50,NMSCNONREF\r
:86:Fee for\r
December\r
:61:261231RD25,5NTRFX/Y\r
:62F:C261231EUR1476,00\r
-}`

export const OFX = `OFXHEADER:100
DATA:OFXSGML
ENCODING:USASCII
CHARSET:1252

<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>USD<BANKACCTFROM><BANKID>1<ACCTID>555<ACCTTYPE>CHECKING</BANKACCTFROM>
<BANKTRANLIST><DTSTART>20261201<DTEND>20261231
<STMTTRN><TRNTYPE>CHECK<DTPOSTED>20261203120000[-5:EST]<TRNAMT>-1,200.00<FITID>F1<CHECKNUM>1042<NAME>Rent &amp; Co</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261204<TRNAMT>+75.25<FITID>F2<NAME>Deposit<MEMO>Desk sale</STMTTRN>
</BANKTRANLIST><LEDGERBAL><BALAMT>875.25<DTASOF>20261231</LEDGERBAL><AVAILBAL><BALAMT>1<DTASOF>20261231</AVAILBAL></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`

export const WEB = '<html><style>td{x:1}</style><table><tr><th>Date<th>Amount<tr><td>01/12/2026</td><td>1,234.50&nbsp;</td></tr></table></html>'

export const EXCEL_2003 = '<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="S"><Table><Row><Cell><Data ss:Type="String">A</Data></Cell><Cell ss:Index="3"><Data ss:Type="Number">1.5</Data></Cell></Row><Row ss:Index="5"><Cell><Data ss:Type="DateTime">2026-12-26T00:00:00.000</Data></Cell></Row></Table></Worksheet></Workbook>'
