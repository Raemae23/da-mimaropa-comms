// src/templates/Memorandum.jsx
import React, { forwardRef } from 'react';
import '../styles/print-layout.css';

import headerImg from '../assets/images/da-header.png';
import footerImg from '../assets/images/da-footer.png';

const Memorandum = forwardRef(({ data }, ref) => {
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
              
              <div className="font-bold uppercase text-left mb-[0]">MEMORANDUM</div>
              <div className="text-left mb-[2.3em] font-normal leading-[1]">
                <div>No. {data.documentNumber || "___"}</div>
                <div>Series of {data.seriesYear || new Date().getFullYear()}</div>
              </div>

              <div className="text-left mb-[1.15em]">
                {/* Routing Block / Addressee */}
                <div className="flex items-start mb-[2.3em]">
                  <div className="w-28 font-bold uppercase tracking-wide">{data.memoAddresseeType || "FOR"}</div>
                  <div className="font-bold ml-1">:</div>
                  <div className="flex-1 ml-2">
                    <div className="font-bold uppercase">{data.memoToName || "ALL DA-MIMAROPA EMPLOYEES"}</div>
                    {data.memoToTitle && <div className="capitalize font-normal">{data.memoToTitle}</div>}
                  </div>
                </div>

                {/* Subject Line */}
                <div className="flex items-start mb-[2.3em]">
                  <div className="w-28 font-bold uppercase tracking-wide">SUBJECT</div>
                  <div className="font-bold ml-1">:</div>
                  <div className="flex-1 uppercase font-bold ml-2">{data.subject || "NO SUBJECT PROVIDED"}</div>
                </div>

                {/* Date Line */}
                <div className="flex items-start">
                  <div className="w-28 font-bold uppercase tracking-wide">DATE</div>
                  <div className="font-bold ml-1">:</div>
                  <div className="flex-1 font-bold ml-2">{data.dateLine || "MONTH DAY, YEAR"}</div>
                </div>
              </div>

              <hr className="border-t-[1px] border-black my-[1.15em]" />

              <div
                className="da-document-body text-justify leading-[1.15] [&_p]:mb-0 [&_ul]:list-disc [&_ul]:pl-8 [&_ol]:list-decimal [&_ol]:pl-8 [&_li]:mb-[0] [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-black [&_td]:p-2 [&_th]:border [&_th]:border-black [&_th]:p-2"
                dangerouslySetInnerHTML={{ __html: content }}
              />

              <div className="mt-[3.45em] text-left leading-[1] page-break-inside-avoid">
                <div className="h-[3em]"></div>
                <div className="font-bold uppercase">{data.signatoryName || "ATTY. CHRISTOPHER R. BAÑAS"}</div>
                <div className="font-bold capitalize">{data.signatoryTitle || "Regional Executive Director"}</div>
                {data.signatoryOffice && <div className="font-bold capitalize">{data.signatoryOffice}</div>}
              </div>

              <div className="mt-[2.3em] text-left page-break-inside-avoid text-[8pt] leading-[1]">
                <div className="uppercase tracking-wide">{data.reviewerInitials || "J.D. CRUZ"}</div>
                <div className="font-normal">{data.reviewerDesignation || "Division Chief"}</div>
              </div>

            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
});

export default Memorandum;