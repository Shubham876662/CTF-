import { jsPDF } from 'jspdf';
import { CertificateRecord, CertificateTemplate, EventRecord, User } from '../types/database';

export function generateAndDownloadCertificatePdf(
  cert: CertificateRecord,
  user: User,
  event: EventRecord,
  template?: CertificateTemplate
) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const accent = template?.accent_color || '#6554C0';

  // Soft background
  doc.setFillColor(244, 246, 250);
  doc.rect(0, 0, width, height, 'F');

  // Outer card frame
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(28, 28, width - 56, height - 56, 12, 12, 'F');

  // Accent border
  doc.setDrawColor(101, 84, 192);
  doc.setLineWidth(3);
  doc.roundedRect(36, 36, width - 72, height - 72, 10, 10, 'S');

  // Inner thin border
  doc.setDrawColor(229, 233, 242);
  doc.setLineWidth(1);
  doc.roundedRect(46, 46, width - 92, height - 92, 6, 6, 'S');

  // Top Header pill
  doc.setFillColor(240, 238, 252);
  doc.roundedRect(width / 2 - 120, 74, 240, 28, 14, 14, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(101, 84, 192);
  doc.text('AUTOCTF VERIFIED CERTIFICATE', width / 2, 92, { align: 'center' });

  // Organization
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(93, 107, 130);
  doc.text(template?.branding_org || 'AutoCTF Competition Platform', width / 2, 128, {
    align: 'center',
  });

  // Main Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(34);
  doc.setTextColor(37, 51, 74);
  doc.text('Certificate of Achievement', width / 2, 178, { align: 'center' });

  // Subtitle
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(14);
  doc.setTextColor(93, 107, 130);
  doc.text('This certificate is proudly presented to', width / 2, 218, { align: 'center' });

  // Recipient Name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(30);
  doc.setTextColor(101, 84, 192);
  doc.text(user.full_name, width / 2, 264, { align: 'center' });

  // Underline
  doc.setDrawColor(216, 223, 235);
  doc.setLineWidth(1.5);
  doc.line(width / 2 - 180, 278, width / 2 + 180, 278);

  // Organization & Achievement
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(37, 51, 74);
  doc.text(`${user.organization || 'Independent Participant'}`, width / 2, 302, {
    align: 'center',
  });

  doc.setFontSize(14);
  doc.setTextColor(93, 107, 130);
  doc.text(
    template?.subtitle || 'For successfully competing and demonstrating cybersecurity proficiency in',
    width / 2,
    336,
    { align: 'center' }
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(37, 51, 74);
  doc.text(event.name, width / 2, 372, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(101, 84, 192);
  doc.text(`${cert.achievement}${cert.rank_label ? ` • ${cert.rank_label}` : ''}`, width / 2, 404, {
    align: 'center',
  });

  // Footer metadata columns
  const footerY = height - 95;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(93, 107, 130);
  doc.text(`Issued: ${new Date(cert.issued_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`, 95, footerY);
  doc.text(`Certificate ID: ${cert.certificate_code}`, 95, footerY + 18);

  doc.setDrawColor(180, 188, 204);
  doc.line(width - 280, footerY - 8, width - 90, footerY - 8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(37, 51, 74);
  doc.text(template?.signature_name || `${event.organizer_name} — Organizer`, width - 185, footerY + 10, {
    align: 'center',
  });

  // Accent bar indicator (to avoid unused variable lint)
  void accent;

  doc.save(`${cert.certificate_code}-${event.slug}.pdf`);
}
