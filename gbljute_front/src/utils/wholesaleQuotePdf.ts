import type { ContainerSpec, OptimizedWholesalePlan, WholesaleCalcLine } from '@/utils/cbm';
import { calcLineMetrics } from '@/utils/cbm';

const money = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export async function downloadWholesaleQuotePdf(params: {
  container: ContainerSpec;
  current: OptimizedWholesalePlan;
  optimized: OptimizedWholesalePlan;
  rows: WholesaleCalcLine[];
}) {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const created = new Date().toLocaleString('en-GB');

  doc.setFillColor(26, 26, 26);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(196, 165, 116);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('GBL JUTE  ·  B2B WHOLESALE', 14, 12);
  doc.setTextColor(251, 249, 245);
  doc.setFontSize(16);
  doc.text('Container load quotation', 14, 21);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(created, pageWidth - 14, 12, { align: 'right' });
  doc.text(`Container ${params.container.label}`, pageWidth - 14, 21, { align: 'right' });

  doc.setTextColor(26, 26, 26);
  doc.setFontSize(8);
  doc.text(
    `Usable ${params.container.usableCbm} CBM (stowage loss applied)  ·  Payload ${params.container.maxWeightKg.toLocaleString()} kg`,
    14,
    36,
  );

  autoTable(doc, {
    startY: 40,
    head: [['Product', 'Unit', 'U/ctn', 'Carton cm', 'Kg/ctn', 'FOB/unit', 'CBM/ctn', 'FOB/CBM']],
    body: params.rows
      .filter((row) => row.name.trim())
      .map((row) => {
        const metrics = calcLineMetrics(row);
        return [
          row.name,
          row.unitType,
          String(metrics.unitsPerCarton),
          `${row.lengthCm}×${row.widthCm}×${row.heightCm}`,
          metrics.cartonWeightKg.toFixed(1),
          `$${money(row.fobPerUnit)}`,
          metrics.cartonCbm.toFixed(4),
          `$${money(metrics.valueDensity)}`,
        ];
      }),
    theme: 'plain',
    styles: { fontSize: 8, textColor: [26, 26, 26], cellPadding: 2 },
    headStyles: {
      fillColor: [232, 223, 208],
      textColor: [92, 87, 78],
      fontStyle: 'bold',
      fontSize: 7,
    },
    alternateRowStyles: { fillColor: [251, 249, 245] },
  });

  const afterInputs = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
    ?.finalY ?? 70;

  autoTable(doc, {
    startY: afterInputs + 8,
    head: [['Optimized mix', 'Cartons', 'Units', 'CBM', 'Weight kg', 'FOB value']],
    body: [
      ...params.optimized.lines.map((line) => [
        line.name,
        String(line.cartons),
        String(line.units),
        line.cbm.toFixed(4),
        line.weightKg.toFixed(1),
        `$${money(line.fobValue)}`,
      ]),
      [
        'TOTAL',
        String(params.optimized.lines.reduce((sum, line) => sum + line.cartons, 0)),
        String(params.optimized.lines.reduce((sum, line) => sum + line.units, 0)),
        params.optimized.totalCbm.toFixed(4),
        params.optimized.totalWeightKg.toFixed(1),
        `$${money(params.optimized.totalValue)}`,
      ],
    ],
    theme: 'plain',
    styles: { fontSize: 8, textColor: [26, 26, 26], cellPadding: 2 },
    headStyles: { fillColor: [109, 124, 97], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7 },
    footStyles: { fillColor: [26, 26, 26], textColor: [251, 249, 245], fontStyle: 'bold' },
  });

  const afterMix = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
    ?.finalY ?? afterInputs + 40;

  doc.setFontSize(9);
  doc.setTextColor(92, 87, 78);
  doc.text(
    `Fill ${params.optimized.fillPct.toFixed(1)}% CBM  ·  ${params.optimized.weightPct.toFixed(1)}% weight  ·  Remaining ${params.optimized.remainingCbm.toFixed(4)} CBM / ${params.optimized.remainingKg.toFixed(0)} kg`,
    14,
    afterMix + 10,
  );
  doc.text(
    `Requested load: ${params.current.totalCbm.toFixed(4)} CBM · ${params.current.totalWeightKg.toFixed(1)} kg · $${money(params.current.totalValue)} FOB`,
    14,
    afterMix + 16,
  );

  doc.save(`GBL-Jute-container-quote-${params.container.label}.pdf`);
}
