// src/templates/OfficialLetter.jsx
import React, { forwardRef } from 'react';
import '../styles/print-layout.css';

import headerImg from '../assets/images/da-header.png';
import footerImg from '../assets/images/da-footer.png';

const OfficialLetter = forwardRef(({ data }, ref) => {
  const content = (data.contentSections || []).join('');

  return (
    <div ref={ref} className="font-serif text-[11pt] text-black bg-white" style={{ width: data.paperSize === 'Folio' ? '8.5in' : '8.27in', margin: '0 auto' }}>
      <table className="w-full border-collapse border-0 border-transparent m-0" style={{ borderSpacing: 0 }}>
        
        <thead className="table-header-group">
          <tr>
            <td className="p-0 border-0">
              <img src={headerImg} alt="DA Letterhead" className="w-full h-auto block" />
            </td>
          </tr>
        </thead>
        
        <tfoot className="table-footer-group">
          <tr>
            <td className="p-0 border-0">
              <img src={footerImg} alt="DA Footer" className="w-full h-auto block" />
            </td>
          </tr>
        </tfoot>

        <tbody>
          <tr>
            <td className="align-top border-0" style={{ padding: '0.1in 1in 0.5in 1.25in' }}>
              
              <div className="text-left mb-[2.3em] font-normal leading-[1]">
                {data.dateLine || "Month DD, YYYY"}
              </div>

              <div className="text-left mb-[2.3em] leading-[1]">
                <div className="font-bold uppercase">{data.addresseeName || "HON. (NAME OF MAYOR)"}</div>
                <div className="capitalize mt-[2pt]">{data.addresseeTitle || "Governor/Congressman/Mayor"}</div>
                <div className="mt-[2pt]">{data.addresseeOffice || "Local Government Unit of [Municipality/City]"}</div>
                <div className="mt-[2pt]">{data.addresseeLocation || "[Province, MIMAROPA Region]"}</div>
              </div>

              {data.thruName && (
                <div className="flex mb-[2.3em] text-left leading-[1]">
                  <div className="w-16 font-normal">Thru:</div>
                  <div>
                    <div className="font-bold uppercase">{data.thruName || "JUAN DELA CRUZ"}</div>
                    <div className="capitalize mt-[2pt]">{data.thruTitle || "Municipal Agriculturist"}</div>
                  </div>
                </div>
              )}

              <div className="font-bold mb-[1.15em] text-left leading-[1]">
                {data.salutation || "Dear Mayor [Last Name]:"}
              </div>

              <div
                className="da-document-body text-justify leading-[1.15] [&_p]:mb-0 [&_ul]:list-disc [&_ul]:pl-8 [&_ol]:list-decimal [&_ol]:pl-8 [&_li]:mb-[0] [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-black [&_td]:p-2 [&_th]:border [&_th]:border-black [&_th]:p-2"
                dangerouslySetInnerHTML={{ __html: content }}
              />

              <div className="mt-[2.3em] text-left leading-[1]">
                {data.complimentaryClose || "Sincerely yours,"}
              </div>

              <div className="mt-[3.45em] text-left leading-[1] page-break-inside-avoid">
                <div className="font-bold uppercase">{data.signatoryName || "ATTY. CHRISTOPHER R. BAÑAS"}</div>
                <div className="font-normal capitalize">{data.signatoryTitle || "Regional Executive Director"}</div>
                {data.signatoryOffice && <div className="font-normal capitalize">{data.signatoryOffice}</div>}
              </div>

              {data.enclosures && (
                <div className="mt-[2.3em] text-left page-break-inside-avoid leading-[1]">
                  Encl.: {data.enclosures}
                </div>
              )}

              <div className="review-initials mt-[2.3em] text-left page-break-inside-avoid text-[8pt] leading-[1]">
                <div className="tracking-wide uppercase">{data.reviewerInitials || "J.D. CRUZ"}</div>
                <div className="font-normal">{data.reviewerDesignation || "Division Chief"}</div>
              </div>

            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
});

export default OfficialLetter;