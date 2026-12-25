import { TEMPLATES, getTemplateMeta, getTemplateDisplayName, getTemplateDisplayDesc, getSheetDims, applyInvoiceColorVars, normalizeCurrency } from '../../core/constants.js';
import { getWorkspaceCurrency, isUsdWorkspace, applyCurrencyModeUi } from '../../core/currency.js';
import { state } from '../../core/state.js';
import { Utils, iconSvg } from '../../core/utils.js';
import { Storage } from '../../core/storage.js';
import { Calc } from '../../core/calc.js';
import { UI } from '../../core/ui.js';
import { createNewInvoice } from '../../core/router.js';
import { Editor } from '../editor/editor.js';

export const Templates = {
  miniPreview(tpl, usd) {
    const id = tpl.id;
    const bodyRows = (bg, accent, bdr) =>
      '<div style="height:8px;width:100%;background:' + bg + ';border-bottom:1.5px solid ' + accent + ';margin-top:2px"></div>' +
      '<div style="height:4px;width:100%;background:' + bdr + ';border-radius:1px"></div>' +
      '<div style="height:4px;width:78%;background:' + bdr + ';border-radius:1px"></div>';
    const usBankLines = '<div style="display:flex;flex-direction:column;gap:3px"><div class="mini-bar light" style="width:42px"></div><div class="mini-bar light" style="width:30px"></div></div>';

    if (id === 'modern') {
      const footLeft = usd ? usBankLines : '<div style="width:26px;height:26px;border:1px solid #BAE6FD;background:#F0F9FF"></div>';
      return '<div class="tpl-mini-paper" style="border-top:4px solid #0284C7;gap:7px"><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #BAE6FD;padding-bottom:6px"><div class="mini-bar" style="width:48px;background:#0C4A6E"></div><div class="mini-bar" style="width:32px;background:#0284C7"></div></div><div class="mini-bar light" style="width:55%"></div>' + bodyRows('#F0F9FF', '#0284C7', '#E0F2FE') + '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div class="mini-bar" style="width:46px;height:7px;background:#0284C7"></div></div></div>';
    }
    if (id === 'corporate') {
      const footLeft = usd ? usBankLines : '<div style="width:28px;height:28px;border:1px solid #F59E0B;background:#FEF3C7"></div>';
      return '<div class="tpl-mini-paper corp"><div class="tpl-mini-corp-head"><div class="mini-bar" style="width:46px;background:#FFFFFF"></div><div class="mini-bar" style="width:28px;height:7px;background:#FDE68A"></div></div><div style="padding:10px 12px;display:flex;flex-direction:column;gap:6px;flex:1"><div class="mini-bar light" style="width:65%"></div>' + bodyRows('#FEF3C7', '#F59E0B', '#E2E8F0') + '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div class="mini-bar" style="width:48px;height:7px;background:#1E3A8A"></div></div></div></div>';
    }
    if (id === 'classic') {
      const footLeft = usd ? usBankLines : '<div style="width:26px;height:26px;border:1px solid #FDA4AF;background:#FFF1F2"></div>';
      return '<div class="tpl-mini-paper classic" style="gap:7px"><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1.5px solid #9F1239;padding-bottom:6px"><div class="mini-bar" style="width:46px;background:#1C1917"></div><div class="mini-bar" style="width:32px;height:7px;background:#9F1239"></div></div><div class="mini-bar light" style="width:55%"></div>' + bodyRows('#FFF1F2', '#9F1239', '#FECDD3') + '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div class="mini-bar" style="width:46px;height:7px;background:#9F1239"></div></div></div>';
    }
    if (id === 'compact') {
      const footLeft = usd ? usBankLines : '<div style="width:24px;height:24px;border:1px solid #5EEAD4;background:#F0FDFA"></div>';
      return '<div class="tpl-mini-paper compact"><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1.5px solid #0D9488;padding-bottom:5px"><div class="mini-bar" style="width:44px;background:#134E4A"></div><div class="mini-bar" style="width:28px;height:6px;background:#0D9488"></div></div><div class="mini-bar light" style="width:56%"></div>' + bodyRows('#CCFBF1', '#0D9488', '#CCFBF1') + '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div class="mini-bar" style="width:44px;height:7px;background:#0D9488"></div></div></div>';
    }
    if (id === 'executive') {
      const footLeft = usd ? usBankLines : '<div style="width:26px;height:26px;border:1px solid #0284C7;background:#E0F2FE"></div>';
      return '<div class="tpl-mini-paper executive"><div class="tpl-mini-exec-head"><div class="mini-bar" style="width:46px;background:#0C4A6E"></div><div class="mini-bar" style="width:28px;background:#0284C7"></div></div><div style="padding:10px 12px;display:flex;flex-direction:column;gap:6px;flex:1"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px"><div class="mini-bar light" style="width:52%"></div><div style="width:40px;height:18px;border-radius:3px;background:#0C4A6E;border-bottom:2px solid #38BDF8"></div></div>' + bodyRows('#E0F2FE', '#0284C7', '#BAE6FD') + '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div style="width:54px;height:28px;border-radius:3px;background:#F0F9FF;border:1px solid #BAE6FD;padding:5px;display:flex;flex-direction:column;justify-content:flex-end"><div class="mini-bar" style="width:100%;height:5px;background:#0369A1"></div></div></div></div></div>';
    }
    if (id === 'obsidian') {
      const footLeft = usd ? usBankLines : '<div style="width:24px;height:24px;border:1px solid #FDBA74;background:#FFF7ED"></div>';
      return '<div class="tpl-mini-paper obsidian"><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #18181B;padding-bottom:6px"><div class="mini-bar" style="width:44px;background:#18181B"></div><div class="mini-bar" style="width:34px;height:9px;background:#EA580C"></div></div><div style="display:flex;justify-content:space-between;align-items:center;gap:6px"><div class="mini-bar light" style="width:50%"></div><div style="width:36px;height:18px;border:1.5px solid #18181B;border-top:3px solid #EA580C;background:#FFF7ED"></div></div>' + bodyRows('#18181B', '#18181B', '#E4E4E7') + '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div style="width:54px;height:14px;background:#18181B;display:flex;align-items:center;justify-content:flex-end;padding:0 4px"><div style="width:24px;height:4px;background:#FDBA74"></div></div></div></div>';
    }
    if (id === 'editorial') {
      const footLeft = usd ? usBankLines : '<div style="width:24px;height:24px;border:1px solid #FDE68A;background:#FFFBEB"></div>';
      return '<div class="tpl-mini-paper editorial"><div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid #D97706;border-bottom:1px solid #D97706;padding:7px 0"><div class="mini-bar" style="width:44px;height:5px;background:#292524"></div><div class="mini-bar" style="width:36px;height:6px;background:#9A3412"></div></div><div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:2px"><div class="mini-bar light" style="width:48%"></div><div style="border-left:2.5px solid #D97706;padding-left:6px;height:18px;background:#FFFBEB;display:flex;align-items:center"><div class="mini-bar" style="width:28px;height:5px;background:#9A3412"></div></div></div><div style="height:2px;background:#D97706;width:100%;margin-top:4px"></div><div class="mini-bar light" style="width:100%"></div><div class="mini-bar light" style="width:74%"></div><div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div style="width:50px;border-top:2px solid #D97706;border-bottom:1.5px solid #9A3412;padding:4px 0"><div class="mini-bar" style="width:100%;height:4px;background:#9A3412"></div></div></div></div>';
    }
    if (id === 'fintech') {
      const footLeft = usd ? usBankLines : '<div style="width:24px;height:24px;border:1px solid #A5B4FC;border-radius:3px;background:#EEF2FF"></div>';
      return '<div class="tpl-mini-paper fintech"><div class="tpl-mini-fintech-bar"></div><div style="border:1px solid #C7D2FE;background:#EEF2FF;border-radius:4px;padding:7px;display:flex;justify-content:space-between;align-items:center"><div class="mini-bar" style="width:42px;height:5px;background:#1E1B4B"></div><div class="mini-bar" style="width:26px;height:5px;background:#4F46E5"></div></div><div style="border:1px solid #C7D2FE;border-radius:4px;padding:6px;display:flex;justify-content:space-between;align-items:center"><div class="mini-bar light" style="width:46%"></div><div style="width:30px;height:14px;border-radius:3px;background:#ECFEFF;border:1px solid #06B6D4"></div></div><div style="border:1px solid #C7D2FE;border-radius:4px;overflow:hidden"><div style="height:8px;background:#EEF2FF;border-bottom:1px solid #4F46E5"></div><div style="padding:5px;display:flex;flex-direction:column;gap:4px"><div class="mini-bar light" style="width:100%"></div><div class="mini-bar light" style="width:78%"></div></div></div><div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div style="width:52px;border:1px solid #C7D2FE;border-radius:4px;overflow:hidden"><div style="height:10px;background:#FFFFFF"></div><div style="height:11px;background:linear-gradient(90deg,#4F46E5,#0891B2)"></div></div></div></div>';
    }
    if (id === 'freelance26') {
      const footLeft = usd ? usBankLines : '<div style="width:24px;height:24px;background:#FFF1F2;border:1px solid #FDA4AF;border-radius:4px"></div>';
      return '<div class="tpl-mini-paper" style="background-color:#FFFFFF;background-image:radial-gradient(rgba(225,29,72,0.2) 1px,transparent 1px),linear-gradient(180deg,rgba(255,228,230,0.6) 0%,transparent 65%);background-size:9px 9px,100% 100%;gap:6px"><div style="background:#FFFFFF;border:1px solid #FECDD3;border-top:3px solid #E11D48;border-radius:4px;padding:7px;display:flex;justify-content:space-between"><div class="mini-bar" style="width:42px;height:5px;background:#1F172A"></div><div class="mini-bar" style="width:26px;height:5px;background:#E11D48"></div></div><div style="display:flex;justify-content:space-between;align-items:center"><div class="mini-bar light" style="width:48%"></div><div style="width:34px;height:16px;border-radius:4px;background:#881337"></div></div>' + bodyRows('#FFE4E6', '#E11D48', '#FECDD3') + '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div style="width:48px;height:16px;background:#FFFFFF;border:1px solid #FECDD3;border-bottom:3px solid #E11D48;border-radius:4px"></div></div></div>';
    }
    if (id === 'creator26') {
      return '<div class="tpl-mini-paper" style="padding:0;background-image:repeating-linear-gradient(-45deg,rgba(221,214,254,0.38) 0px,rgba(221,214,254,0.38) 5px,transparent 5px,transparent 11px)"><div style="background:linear-gradient(125deg,#4C1D95 0%,#5B21B6 65%,#DB2777 65%,#BE185D 100%);height:36px;padding:10px;display:flex;justify-content:space-between;align-items:center"><div class="mini-bar" style="width:44px;background:#FFFFFF"></div><div class="mini-bar" style="width:26px;background:#FBCFE8"></div></div><div style="padding:9px;display:flex;flex-direction:column;gap:6px;flex:1"><div style="display:flex;justify-content:space-between;gap:5px"><div style="background:#FFFFFF;border:1px solid #DDD6FE;border-radius:3px;height:18px;flex:1"></div><div style="background:#FFFFFF;border:1.5px solid #DB2777;border-radius:3px;height:18px;width:36px"></div></div>' + bodyRows('#4C1D95', '#4C1D95', '#EDE9FE') + '<div style="margin-top:auto;margin-left:auto;width:52px;height:16px;background:#FFFFFF;border:1px solid #DDD6FE;border-top:2.5px solid #DB2777;border-radius:3px"></div></div></div>';
    }
    if (id === 'fashion26') {
      return '<div class="tpl-mini-paper" style="position:relative;padding:14px;background-color:#FFFDF8;background-image:repeating-linear-gradient(90deg,transparent 0,transparent 12px,rgba(251,191,36,0.2) 12px,rgba(251,191,36,0.2) 13px)"><div style="position:absolute;inset:5px;border:1px solid #451A03;pointer-events:none"></div><div style="position:absolute;inset:8px;border:1px solid #D97706;pointer-events:none"></div><div style="border-bottom:1px solid #451A03;padding-bottom:6px;display:flex;justify-content:space-between"><div class="mini-bar" style="width:36px;height:4px;background:#451A03"></div><div class="mini-bar" style="width:42px;height:5px;background:#92400E"></div></div><div class="mini-bar light" style="width:52%"></div>' + bodyRows('rgba(254,243,199,0.75)', '#451A03', '#FDE68A') + '<div style="margin-top:auto;margin-left:auto;width:50px;height:13px;background:#451A03;display:flex;align-items:center;justify-content:flex-end;padding:0 4px"><div style="width:22px;height:3px;background:#FDE68A"></div></div></div>';
    }
    if (id === 'boutique26') {
      return '<div class="tpl-mini-paper" style="border-top:5px solid #F472B6;background-image:radial-gradient(circle at 86% 8%,rgba(251,207,232,0.85) 0%,transparent 48%),radial-gradient(circle at 12% 94%,rgba(245,208,254,0.7) 0%,transparent 45%)"><div style="border-bottom:1px solid #BE185D;padding-bottom:6px;display:flex;justify-content:space-between"><div class="mini-bar" style="width:42px;height:5px;background:#500724"></div><div class="mini-bar" style="width:34px;height:5px;background:#BE185D"></div></div><div style="display:flex;justify-content:space-between;align-items:center"><div class="mini-bar light" style="width:48%"></div><div style="width:34px;height:16px;border-radius:6px;border:1px solid #BE185D;background:#FDF2F8"></div></div>' + bodyRows('rgba(252,231,243,0.85)', '#BE185D', '#F9A8D4') + '<div style="margin-top:auto;margin-left:auto;width:50px;height:18px;border-radius:5px;border:1px solid #F9A8D4;background:#FDF2F8"></div></div>';
    }
    if (id === 'furniture26') {
      return '<div class="tpl-mini-paper" style="border-top:6px solid #7C2D12;border-bottom:4px solid #D97706;background-image:linear-gradient(rgba(124,45,18,0.08) 1px,transparent 1px),linear-gradient(90deg,rgba(124,45,18,0.08) 1px,transparent 1px);background-size:12px 12px"><div style="background:#FFFFFF;border:1px solid #7C2D12;padding:6px;display:flex;justify-content:space-between"><div class="mini-bar" style="width:44px;height:5px;background:#431407"></div><div class="mini-bar" style="width:28px;height:6px;background:#7C2D12"></div></div><div style="display:flex;justify-content:space-between;gap:5px"><div style="background:#FFFFFF;border:1px solid #FED7AA;height:18px;flex:1"></div><div style="background:#7C2D12;border-left:3px solid #F59E0B;height:18px;width:36px"></div></div>' + bodyRows('#FFEDD5', '#7C2D12', '#FED7AA') + '<div style="margin-top:auto;margin-left:auto;width:50px;height:18px;background:#FFFFFF;border:1.5px solid #7C2D12;border-bottom:3px solid #D97706"></div></div>';
    }
    if (id === 'interior26') {
      return '<div class="tpl-mini-paper" style="padding:0;background-color:#F8FCFF;background-image:linear-gradient(rgba(2,132,199,0.16) 1px,transparent 1px),linear-gradient(90deg,rgba(2,132,199,0.16) 1px,transparent 1px);background-size:12px 12px"><div style="background:#0C4A6E;border-bottom:3px solid #38BDF8;height:34px;padding:10px;display:flex;justify-content:space-between;align-items:center"><div class="mini-bar" style="width:46px;background:#E0F2FE"></div><div class="mini-bar" style="width:24px;background:#7DD3FC"></div></div><div style="padding:9px;display:flex;flex-direction:column;gap:6px;flex:1"><div style="display:flex;justify-content:space-between;gap:5px"><div style="background:#FFFFFF;border:1px solid #7DD3FC;height:16px;flex:1"></div><div style="background:#0284C7;height:16px;width:34px"></div></div><div style="background:#FFFFFF;border:1px solid #0284C7;padding:4px;display:flex;flex-direction:column;gap:4px"><div style="height:6px;background:#E0F2FE"></div><div style="height:3px;background:#BAE6FD"></div></div><div style="margin-top:auto;margin-left:auto;width:50px;height:16px;background:#FFFFFF;border:1px solid #0284C7"></div></div></div>';
    }
    if (id === 'saas26') {
      return '<div class="tpl-mini-paper" style="background-image:radial-gradient(ellipse at 100% 0%,rgba(199,210,254,0.85) 0%,transparent 52%),radial-gradient(ellipse at 0% 100%,rgba(153,246,228,0.6) 0%,transparent 48%);gap:6px"><div style="background:#FFFFFF;border:1px solid #C7D2FE;border-radius:6px;padding:7px;display:flex;justify-content:space-between"><div class="mini-bar" style="width:42px;height:5px;background:#1E1B4B"></div><div class="mini-bar" style="width:26px;height:5px;background:#4338CA"></div></div><div style="display:flex;justify-content:space-between;gap:5px"><div class="mini-bar light" style="width:48%;margin-top:5px"></div><div style="width:32px;height:16px;border-radius:5px;background:#CCFBF1;border:1px solid #0D9488"></div></div><div style="background:#FFFFFF;border:1px solid #C7D2FE;border-radius:6px;overflow:hidden"><div style="height:9px;background:#312E81"></div><div style="padding:5px;display:flex;flex-direction:column;gap:4px"><div class="mini-bar light"></div><div class="mini-bar light" style="width:74%"></div></div></div><div style="margin-top:auto;margin-left:auto;width:50px;height:13px;border-radius:4px;background:linear-gradient(90deg,#4338CA,#0D9488)"></div></div>';
    }
    if (id === 'studio26') {
      return '<div class="tpl-mini-paper" style="background-image:linear-gradient(rgba(17,24,39,0.08) 1px,transparent 1px),linear-gradient(90deg,rgba(17,24,39,0.08) 1px,transparent 1px);background-size:10px 10px;gap:7px"><div style="background:#FEF08A;border:1.5px solid #111827;box-shadow:3px 3px 0 #111827;padding:7px;display:flex;justify-content:space-between"><div class="mini-bar" style="width:42px;height:5px;background:#111827"></div><div class="mini-bar" style="width:26px;height:6px;background:#111827"></div></div><div style="display:flex;justify-content:space-between;gap:6px"><div class="mini-bar light" style="width:48%;margin-top:6px"></div><div style="width:34px;height:16px;background:#FFFFFF;border:1.5px solid #111827;box-shadow:2px 2px 0 #1D4ED8"></div></div><div style="background:#FFFFFF;border:1.5px solid #111827"><div style="height:9px;background:#1D4ED8"></div><div style="padding:4px"><div class="mini-bar light"></div></div></div><div style="margin-top:auto;margin-left:auto;width:48px;height:16px;background:#FFFFFF;border:1.5px solid #111827;box-shadow:2px 2px 0 #F43F5E"></div></div>';
    }
    if (id === 'bistro26') {
      return '<div class="tpl-mini-paper" style="position:relative;padding:14px;background-color:#FFFDF5;background-image:radial-gradient(rgba(127,29,29,0.14) 1px,transparent 1px);background-size:7px 7px"><div style="position:absolute;inset:5px;border:1.5px solid #7F1D1D;pointer-events:none"></div><div style="background:#FFFDF5;border-top:1.5px solid #7F1D1D;border-bottom:1.5px solid #7F1D1D;padding:6px;display:flex;justify-content:space-between"><div class="mini-bar" style="width:40px;height:5px;background:#450A0A"></div><div class="mini-bar" style="width:30px;height:5px;background:#7F1D1D"></div></div><div style="background:#FFFFFF;padding:5px;display:flex;flex-direction:column;gap:5px"><div style="height:5px;background:#FEF3C7;border-bottom:1px solid #7F1D1D"></div><div style="border-bottom:1px dotted #7F1D1D;height:5px"></div></div><div style="margin-top:auto;margin-left:auto;width:48px;height:14px;background:#FFFFFF;border:1px solid #7F1D1D;border-top:3px solid #D97706"></div></div>';
    }
    if (id === 'retail26') {
      return '<div class="tpl-mini-paper" style="padding:0;gap:6px"><div style="height:8px;background:linear-gradient(90deg,#EA580C 0%,#EA580C 34%,#1D4ED8 34%,#1D4ED8 68%,#10B981 68%,#10B981 100%)"></div><div style="padding:0 10px 10px;display:flex;flex-direction:column;gap:6px;flex:1"><div style="border-bottom:1.5px dashed #1D4ED8;padding-bottom:6px;display:flex;justify-content:space-between"><div class="mini-bar" style="width:44px;background:#1E293B"></div><div class="mini-bar" style="width:30px;height:6px;background:#EA580C"></div></div><div style="display:flex;justify-content:space-between;align-items:center"><div class="mini-bar light" style="width:48%"></div><div style="width:34px;height:15px;border-radius:3px;background:#EA580C"></div></div>' + bodyRows('#FFEDD5', '#EA580C', '#FED7AA') + '<div style="margin-top:auto;margin-left:auto;width:52px;border-top:1.5px dashed #1D4ED8;border-bottom:3px solid #EA580C;height:12px"></div></div></div>';
    }
    if (id === 'clinic26') {
      return '<div class="tpl-mini-paper" style="background-image:radial-gradient(circle at 0% 0%,rgba(186,230,253,0.85) 0%,transparent 48%),radial-gradient(circle at 100% 100%,rgba(221,214,254,0.8) 0%,transparent 46%);gap:6px"><div style="background:#FFFFFF;border:1px solid #BAE6FD;border-left:4px solid #0284C7;border-radius:5px;padding:7px;display:flex;justify-content:space-between"><div class="mini-bar" style="width:42px;height:5px;background:#0F172A"></div><div class="mini-bar" style="width:26px;height:5px;background:#0284C7"></div></div><div style="background:#FFFFFF;border:1px solid #BAE6FD;border-radius:5px;padding:6px;display:flex;flex-direction:column;gap:4px"><div style="height:6px;background:#E0F2FE"></div><div class="mini-bar light"></div><div class="mini-bar light" style="width:74%"></div></div><div style="margin-top:auto;margin-left:auto;width:50px;height:18px;border-radius:5px;background:#FFFFFF;border:1px solid #C4B5FD"></div></div>';
    }
    if (id === 'gallery26') {
      return '<div class="tpl-mini-paper" style="background-image:linear-gradient(135deg,rgba(245,208,254,0.85) 0%,rgba(245,208,254,0.85) 34px,transparent 34px),linear-gradient(315deg,rgba(199,210,254,0.75) 0%,rgba(199,210,254,0.75) 30px,transparent 30px)"><div style="border-bottom:1.5px solid #3B0764;padding-bottom:6px;display:flex;justify-content:space-between"><div class="mini-bar" style="width:40px;height:5px;background:#1F172A"></div><div class="mini-bar" style="width:36px;height:7px;background:#A21CAF"></div></div><div style="display:flex;justify-content:space-between;align-items:center"><div class="mini-bar light" style="width:48%"></div><div style="width:34px;height:16px;background:#3B0764;border-bottom:3px solid #D946EF"></div></div>' + bodyRows('#FAE8FF', '#A21CAF', '#F3E8FF') + '<div style="margin-top:auto;margin-left:auto;width:48px;border-top:2.5px solid #A21CAF;height:12px;background:#FFFFFF"></div></div>';
    }
    if (id === 'cb-modern-studio') {
      const footLeft = usd ? usBankLines : '<div style="width:24px;height:24px;border:1px solid #D7E7DD;border-radius:4px;background:#F2FAF5"></div>';
      return '<div class="tpl-mini-paper" style="gap:6px"><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #D7E7DD;padding-bottom:5px"><div class="mini-bar" style="width:42px;height:5px"></div><div class="mini-bar green" style="width:28px;height:6px;background:#14A44A"></div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:5px"><div style="height:18px;border-radius:4px;background:#F2FAF5;border:1px solid #D7E7DD"></div><div style="height:18px;border-radius:4px;background:#F2FAF5;border:1px solid #D7E7DD"></div></div>' + bodyRows('#14A44A', '#14A44A', '#D7E7DD') + '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div style="width:52px;border-radius:4px;background:#F2FAF5;border:1px solid #D7E7DD;overflow:hidden"><div style="height:8px"></div><div style="height:9px;background:#14A44A"></div></div></div></div>';
    }
    if (id === 'cb-corporate-ocean') {
      const footLeft = usd ? usBankLines : '<div style="width:24px;height:24px;border:1px solid #BFDBFE;border-radius:4px;background:#EFF6FF"></div>';
      return '<div class="tpl-mini-paper" style="gap:6px"><div style="background:#1D4ED8;border-radius:5px;padding:7px 8px;display:flex;justify-content:space-between;align-items:center"><div class="mini-bar" style="width:42px;height:5px;background:#FFFFFF"></div><div style="width:24px;height:7px;border-radius:99px;background:rgba(255,255,255,0.28)"></div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:5px"><div style="height:17px;border-radius:4px;background:#EFF6FF;border:1px solid #BFDBFE"></div><div style="height:17px;border-radius:4px;background:#EFF6FF;border:1px solid #BFDBFE"></div></div>' + bodyRows('#1D4ED8', '#1D4ED8', '#BFDBFE') + '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div style="width:50px;height:14px;border-radius:4px;background:#1D4ED8"></div></div></div>';
    }
    if (id === 'cb-editorial-serif') {
      const footLeft = usd ? usBankLines : '<div style="width:24px;height:24px;border:1px solid #FECDD3;background:#FFF1F2"></div>';
      return '<div class="tpl-mini-paper" style="border-top:3px solid #BE123C;gap:6px"><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1.5px solid #BE123C;padding-bottom:6px"><div class="mini-bar" style="width:40px;height:5px;background:#1F1720"></div><div class="mini-bar" style="width:34px;height:7px;background:#BE123C"></div></div><div style="display:flex;justify-content:space-between;align-items:center"><div class="mini-bar light" style="width:50%"></div><div style="border-left:2.5px solid #BE123C;height:16px;width:30px;background:#FFF1F2"></div></div>' + bodyRows('#BE123C', '#BE123C', '#FECDD3') + '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div style="width:50px;background:#FFF1F2;border:1px solid #FECDD3"><div style="height:7px"></div><div style="height:8px;background:#BE123C"></div></div></div></div>';
    }
    if (id === 'cb-obsidian-minimal') {
      const footLeft = usd ? usBankLines : '<div style="width:24px;height:24px;border:1px solid #0891B2;border-radius:4px;background:#F4F4F5"></div>';
      return '<div class="tpl-mini-paper" style="gap:6px"><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #E4E4E7;padding-bottom:5px"><div class="mini-bar" style="width:42px;background:#18181B"></div><div class="mini-bar" style="width:30px;height:7px;background:#18181B"></div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:5px"><div style="height:18px;border-radius:4px;background:#F4F4F5;border:1px solid #E4E4E7"></div><div style="height:18px;border-radius:4px;background:#F4F4F5;border:1px solid #E4E4E7;border-top:2.5px solid #0891B2"></div></div>' + bodyRows('#18181B', '#18181B', '#E4E4E7') + '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div style="width:52px;border-radius:4px;background:#F4F4F5;border:1px solid #E4E4E7;overflow:hidden"><div style="height:7px"></div><div style="height:9px;background:#18181B"></div></div></div></div>';
    }
    if (id === 'cb-freelance-plum') {
      const footLeft = usd ? usBankLines : '<div style="width:24px;height:24px;border:1px solid #DDD6FE;border-radius:6px;background:#F5F3FF"></div>';
      return '<div class="tpl-mini-paper" style="gap:6px"><div style="background:#F5F3FF;border:1px solid #DDD6FE;border-radius:6px;padding:7px;display:flex;justify-content:space-between;align-items:center"><div class="mini-bar" style="width:40px;height:5px;background:#1E1B4B"></div><div class="mini-bar" style="width:30px;height:6px;background:#6D28D9"></div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:5px"><div style="height:17px;border-radius:6px;background:#F5F3FF;border:1px solid #DDD6FE"></div><div style="height:17px;border-radius:6px;background:#F5F3FF;border:1px solid #DDD6FE"></div></div>' + bodyRows('#6D28D9', '#6D28D9', '#DDD6FE') + '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div style="width:52px;border-radius:6px;background:#F5F3FF;border:1px solid #DDD6FE;overflow:hidden"><div style="height:7px"></div><div style="height:9px;background:#6D28D9"></div></div></div></div>';
    }
    const footLeft = usd ? usBankLines : '<div style="width:26px;height:26px;border:1px solid #BAE6FD"></div>';
    return '<div class="tpl-mini-paper ' + id + '"><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #E5E5E5;padding-bottom:6px"><div class="mini-bar" style="width:48px"></div><div class="mini-bar" style="width:32px;background:#0284C7"></div></div><div class="mini-bar light" style="width:55%"></div><div class="mini-bar light" style="width:100%;margin-top:4px"></div><div class="mini-bar light" style="width:100%"></div><div class="mini-bar light" style="width:76%"></div><div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">' + footLeft + '<div class="mini-bar" style="width:44px;height:7px;background:#0284C7"></div></div></div>';
  },
  renderCard(tpl, selected) {
    const dispName = getTemplateDisplayName(tpl);
    const dispDesc = getTemplateDisplayDesc(tpl);
    const usd = isUsdWorkspace();
    return (
      '<article class="tpl-card' + (selected ? ' is-selected' : '') + '">' +
        '<div class="tpl-preview-stage" role="button" tabindex="0" data-view-tpl="' + tpl.id + '" aria-label="View ' + Utils.esc(dispName) + ' template">' +
          this.miniPreview(tpl, usd) +
          '<span class="tpl-stage-hint">' + iconSvg('eye') + '<span>View Full Preview</span></span>' +
        '</div>' +
        '<div class="tpl-card-body">' +
          '<div>' +
            '<div class="tpl-card-head">' +
              '<div class="tpl-card-title">' + Utils.esc(dispName) + '</div>' +
              '<div class="tpl-tag-row">' +
                (tpl.tier === 'premium' ? '<span class="tpl-tier-tag">Premium</span>' : '') +
              '</div>' +
            '</div>' +
            '<div class="tpl-card-desc">' + Utils.esc(dispDesc) + '</div>' +
          '</div>' +
          '<div class="tpl-card-actions">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-view-tpl="' + tpl.id + '">' + iconSvg('eye') + '<span>View Template</span></button>' +
            '<button type="button" class="btn ' + (selected ? 'btn-mint' : 'btn-primary') + ' btn-sm" data-set-tpl="' + tpl.id + '">' + (selected ? 'Active Default' : 'Apply as Default') + '</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-try-tpl="' + tpl.id + '">Use in New Invoice</button>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  },
  buildSampleInvoice(tpl) {
    const s = state.data.settings;
    const usd = isUsdWorkspace();
    const div = usd ? 40 : 1;
    const sampleItemsByCat = {
      fashion: usd
        ? [
            { description: 'Tailored Cashmere Blazer — Ivory', quantity: 2, rate: 165, discount: 0 },
            { description: 'Italian Linen Dress Shirt', quantity: 1, rate: 140, discount: 5 },
            { description: 'Express Tailoring & Garment Packaging', quantity: 1, rate: 35, discount: 0 },
          ]
        : [
            { description: 'Handloom Silk Kurta Set — Size M (Ivory)', quantity: 2, rate: Math.round(4800 / div), discount: 0 },
            { description: 'Embroidered Linen Nehru Jacket', quantity: 1, rate: Math.round(6500 / div), discount: 5 },
            { description: 'Express Garment Alterations & Packaging', quantity: 1, rate: Math.round(950 / div), discount: 0 },
          ],
      freelancing: [
        { description: 'Product UI/UX Design Sprint (Figma Prototype)', quantity: 1, rate: Math.round(28000 / div), discount: 0 },
        { description: 'Responsive Frontend Implementation (React)', quantity: 20, rate: Math.round(1600 / div), discount: 0 },
        { description: 'Design Handoff & QA Review', quantity: 1, rate: Math.round(6000 / div), discount: 10 },
      ],
      furniture: [
        { description: 'Solid Teak 6-Seater Dining Table (Matte Finish)', quantity: 1, rate: Math.round(46000 / div), discount: 5 },
        { description: 'Upholstered Walnut Dining Chairs', quantity: 6, rate: Math.round(5200 / div), discount: 0 },
        { description: 'White-Glove Delivery & Assembly', quantity: 1, rate: Math.round(3500 / div), discount: 0 },
      ],
      agency: [
        { description: 'Brand Identity & Design System Retainer', quantity: 1, rate: Math.round(55000 / div), discount: 0 },
        { description: 'Performance Landing Page Campaign', quantity: 2, rate: Math.round(18500 / div), discount: 0 },
        { description: 'Analytics Setup & Conversion Audit', quantity: 1, rate: Math.round(12000 / div), discount: 0 },
      ],
      hospitality: [
        { description: 'Signature Buffet Catering (60 Guests)', quantity: 60, rate: Math.round(850 / div), discount: 0 },
        { description: 'Artisan Dessert & Beverage Station', quantity: 1, rate: Math.round(14500 / div), discount: 0 },
        { description: 'Event Service Staff & Table Styling', quantity: 1, rate: Math.round(7500 / div), discount: 0 },
      ],
      retail: [
        { description: 'Essential Cotton Crewneck Tee (Pack of 10)', quantity: 3, rate: Math.round(4200 / div), discount: 5 },
        { description: 'Canvas Everyday Tote Bag — Sage Trim', quantity: 12, rate: Math.round(680 / div), discount: 0 },
        { description: 'Custom Gift Box Packaging', quantity: 12, rate: Math.round(120 / div), discount: 0 },
      ],
      health: [
        { description: 'Comprehensive Wellness Consultation', quantity: 1, rate: Math.round(2500 / div), discount: 0 },
        { description: 'Preventive Diagnostic Lab Panel', quantity: 1, rate: Math.round(4800 / div), discount: 0 },
        { description: 'Follow-Up Nutrition & Care Plan', quantity: 2, rate: Math.round(1200 / div), discount: 0 },
      ],
      events: [
        { description: 'Full-Day Editorial Event Photography', quantity: 1, rate: Math.round(38000 / div), discount: 0 },
        { description: 'Highlight Film Edit & Color Grading', quantity: 1, rate: Math.round(22000 / div), discount: 0 },
        { description: 'Archival Linen Print Album (40 Pages)', quantity: 2, rate: Math.round(4500 / div), discount: 0 },
      ],
      business: [
        { description: usd ? 'Quarterly Financial & Tax Advisory' : 'Quarterly Financial & GST Advisory', quantity: 1, rate: Math.round(24000 / div), discount: 0 },
        { description: 'Operations Workflow Audit & Documentation', quantity: 2, rate: Math.round(11500 / div), discount: 5 },
        { description: 'Team Onboarding Workshop', quantity: 1, rate: Math.round(8000 / div), discount: 0 },
      ],
    };
    const items = (sampleItemsByCat[tpl.category] || sampleItemsByCat.business).map((it) => ({
      id: 'sample-' + Math.random().toString(36).slice(2, 7),
      ...it,
    }));
    return {
      id: 'tpl-preview-sample',
      invoiceNumber: 'INV-2026-042',
      title: usd ? 'INVOICE' : 'TAX INVOICE',
      issueDate: Utils.today(0),
      dueDate: Utils.today(Number(s.termsDays) || 14),
      currency: usd ? 'USD' : 'INR',
      taxMode: usd ? (s.taxMode === 'none' ? 'none' : 'sales_tax') : (s.taxMode === 'none' ? 'cgst_sgst' : (s.taxMode || 'cgst_sgst')),
      taxRate: usd ? (s.taxMode === 'sales_tax' && Number.isFinite(Number(s.taxRate)) ? Number(s.taxRate) : 8.25) : (Number.isFinite(Number(s.taxRate)) && Number(s.taxRate) > 0 ? Number(s.taxRate) : 18),
      discountMode: 'percent',
      discountValue: 0,
      manualStatus: 'auto',
      payments: [],
      businessName: s.companyName || 'Studio North',
      businessAddress: usd ? (s.usAddress || '248 Congress Ave, Suite 400, Austin, TX 78701') : (s.address || '248 Indiranagar 100 Feet Road, Bengaluru 560038'),
      businessEmail: usd ? (s.usEmail || 'billing@studionorth.com') : (s.email || 'billing@studionorth.in'),
      businessPhone: usd ? (s.usPhone || '+1 (512) 555-0148') : (s.phone || '+91 98765 43210'),
      businessGstin: usd ? (s.ein || '84-2910452') : (s.gstin || '29ABCDE1234F1Z5'),
      logoDataUrl: s.logoDataUrl || '',
      signatureDataUrl: s.signatureDataUrl || '',
      clientName: usd ? 'Jordan Mercer' : 'Aarav Mehta',
      clientCompany: usd ? 'Northstar Retail LLC' : 'Verdant Living Pvt. Ltd.',
      clientAddress: usd ? '500 Market St, San Francisco, CA 94105' : '14 Bandra West, Mumbai 400050',
      clientEmail: usd ? 'ap@northstarretail.com' : 'accounts@verdantliving.in',
      clientPhone: usd ? '+1 (415) 555-0192' : '+91 98201 11223',
      clientGstin: usd ? '94-3812044' : '27AADCV1234K1Z2',
      items,
      notes: s.defaultNotes || 'Thank you for your business. Please reference the invoice number with your payment.',
      payInstructions: usd ? (s.usdPayInstructions || 'Pay via ACH, Wire, or Zelle within due date.') : (s.payInstructions || (s.upiId ? 'Pay instantly via UPI: ' + s.upiId : 'Pay via UPI or NEFT / IMPS within due date.')),
      bankName: usd ? (s.usdBankName || 'JPMorgan Chase Bank') : (s.bankName || 'HDFC Bank'),
      bankHolder: usd ? (s.usdBankHolder || s.companyName || 'Studio North LLC') : (s.bankHolder || s.companyName || 'Studio North'),
      bankAcct: usd ? (s.usdBankAcct || '98400127481') : (s.bankAcct || '50200048192831'),
      bankIfsc: usd ? '' : (s.bankIfsc || 'HDFC0001234'),
      bankAch: usd ? (s.usdAchRouting || '021000021') : '',
      bankSwift: usd ? (s.usdSwiftBic || 'CHASUS33XXX') : '',
      bankZelle: usd ? (s.usdZelle || '') : '',
      signatoryLabel: 'Authorized Signatory',
      template: tpl.id,
      headingAlign: s.headingAlign || 'right',
      logoPos: s.logoPos || 'left',
      showSig: s.showSigDefault !== false,
      showShip: false,
      showBank: usd || Boolean(s.showBankDefault),
      showNotes: true,
      qr: {
        enabled: !usd && s.showQrDefault !== false,
        upiId: usd ? '' : (s.upiId || 'sample@upi'),
        caption: 'Scan to pay via UPI',
        zone: 'bottom-left',
        x: 52,
        y: 904,
        size: 106,
      },
    };
  },
  fitModalSheet() {
    const stage = document.getElementById('tpl-modal-stage');
    const outer = document.getElementById('tpl-modal-outer');
    const frame = document.getElementById('tpl-modal-frame');
    if (!stage || !outer || !frame) return;
    const dims = getSheetDims({ currency: getWorkspaceCurrency() });
    const avail = Math.max(240, stage.clientWidth - (window.innerWidth <= 640 ? 12 : 24));
    const scale = Math.min(1, avail / dims.w);
    frame.style.transform = 'scale(' + scale.toFixed(4) + ')';
    outer.style.width = Math.round(dims.w * scale) + 'px';
    outer.style.height = Math.round(dims.h * scale) + 'px';
  },
  openPreview(tplId) {
    const idx = TEMPLATES.findIndex((t) => t.id === tplId);
    if (idx < 0) return;
    const tpl = TEMPLATES[idx];
    const prevTpl = TEMPLATES[(idx - 1 + TEMPLATES.length) % TEMPLATES.length];
    const nextTpl = TEMPLATES[(idx + 1) % TEMPLATES.length];
    const s = state.data.settings;
    const selected = s.template === tpl.id;
    const inv = this.buildSampleInvoice(tpl);
    const usd = inv.currency === 'USD';
    const t = Calc.invoice(inv);
    const hasDiscCol = inv.items.some((x) => Number(x.discount) > 0);
    const itemsRows = inv.items.map((it) =>
      '<tr>' +
        '<td>' + Utils.esc(it.description || '—') + '</td>' +
        '<td class="r mono-cell">' + Utils.esc(it.quantity) + '</td>' +
        '<td class="r mono-cell">' + Utils.esc(Utils.money(it.rate, inv.currency)) + '</td>' +
        (hasDiscCol ? '<td class="r mono-cell">' + (Number(it.discount) > 0 ? it.discount + '%' : '—') + '</td>' : '') +
        '<td class="r mono-cell fw-600">' + Utils.esc(Utils.money(Calc.lineTotal(it), inv.currency)) + '</td>' +
      '</tr>'
    ).join('');
    const bankText = [
      inv.bankHolder ? 'Account Name: ' + inv.bankHolder : '',
      inv.bankName ? 'Bank: ' + inv.bankName : '',
      inv.bankAcct ? (usd ? 'Account #: ' : 'A/C: ') + inv.bankAcct : '',
      !usd && inv.bankIfsc ? 'IFSC: ' + inv.bankIfsc : '',
      usd && inv.bankAch ? 'ACH Routing #: ' + inv.bankAch : '',
      usd && inv.bankSwift ? 'SWIFT / BIC: ' + inv.bankSwift : '',
      usd && inv.bankZelle ? 'Zelle: ' + inv.bankZelle : '',
    ].filter(Boolean).join('\n');
    const taxLbl = usd ? 'EIN / Tax ID' : 'GSTIN';

    const sheetHtml =
      '<article class="a4-sheet tpl-' + Utils.esc(tpl.id) + (usd ? ' is-letter' : '') + '" id="tpl-preview-sheet">' +
        '<div class="a4-header' + (inv.logoPos === 'right' ? ' logo-right' : '') + '">' +
          '<div class="a4-biz-col">' +
            (inv.logoDataUrl ? '<img src="' + Utils.esc(inv.logoDataUrl) + '" class="a4-logo-img" alt="Logo" />' : '') +
            '<div class="a4-biz-name">' + Utils.esc(inv.businessName) + '</div>' +
            '<div class="a4-biz-text">' + Utils.esc(inv.businessAddress) + '</div>' +
            '<div class="a4-biz-text">' + Utils.esc([inv.businessEmail, inv.businessPhone].filter(Boolean).join(' · ')) + '</div>' +
            '<div class="a4-biz-text mono">' + taxLbl + ': ' + Utils.esc(inv.businessGstin) + '</div>' +
          '</div>' +
          '<div class="a4-meta-col">' +
            '<div class="a4-heading-bar align-' + Utils.esc(inv.headingAlign) + '"><div class="a4-doc-title">' + Utils.esc(inv.title) + '</div></div>' +
            '<table class="a4-meta-table">' +
              '<tr><td>Number</td><td>' + Utils.esc(inv.invoiceNumber) + '</td></tr>' +
              '<tr><td>Issue Date</td><td>' + Utils.esc(Utils.fmtDate(inv.issueDate)) + '</td></tr>' +
              '<tr><td>Due Date</td><td>' + Utils.esc(Utils.fmtDate(inv.dueDate)) + '</td></tr>' +
            '</table>' +
          '</div>' +
        '</div>' +
        '<div class="a4-parties no-ship">' +
          '<div>' +
            '<div class="a4-party-lbl">BILL TO</div>' +
            '<div class="a4-party-name">' + Utils.esc(inv.clientName) + '</div>' +
            '<div class="a4-party-text fw-500">' + Utils.esc(inv.clientCompany) + '</div>' +
            '<div class="a4-party-text">' + Utils.esc(inv.clientAddress) + '</div>' +
            '<div class="a4-party-text">' + Utils.esc(inv.clientEmail + ' · ' + inv.clientPhone) + '</div>' +
            '<div class="a4-party-text mono">' + taxLbl + ': ' + Utils.esc(inv.clientGstin) + '</div>' +
          '</div>' +
          '<div class="a4-due-box">' +
            '<div class="a4-due-lbl">Amount Due</div>' +
            '<div class="a4-due-val">' + Utils.esc(Utils.money(t.balance, inv.currency)) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="a4-table-wrap">' +
          '<table class="a4-table">' +
            '<thead><tr><th>ITEM / DESCRIPTION</th><th class="r" style="width:64px">QTY</th><th class="r" style="width:105px">RATE</th>' + (hasDiscCol ? '<th class="r" style="width:60px">DISC</th>' : '') + '<th class="r" style="width:116px">AMOUNT</th></tr></thead>' +
            '<tbody>' + itemsRows + '</tbody>' +
          '</table>' +
        '</div>' +
        '<div class="a4-summary-grid">' +
          '<div class="a4-left-info">' +
            '<div><div class="a4-block-lbl">NOTES / TERMS</div><div class="a4-block-text">' + Utils.esc(inv.notes) + '</div></div>' +
            '<div><div class="a4-block-lbl">PAYMENT INSTRUCTIONS</div><div class="a4-block-text">' + Utils.esc(inv.payInstructions) + '</div></div>' +
            (inv.showBank ? '<div><div class="a4-block-lbl">' + (usd ? 'US BANK / ACH & WIRE DETAILS' : 'BANK DETAILS') + '</div><div class="a4-block-text mono">' + Utils.esc(bankText) + '</div></div>' : '') +
          '</div>' +
          '<div class="a4-totals-box">' +
            '<div class="a4-tot-row"><span>Subtotal</span><span class="v">' + Utils.esc(Utils.money(t.subtotal, inv.currency)) + '</span></div>' +
            (t.discountAmount > 0 ? '<div class="a4-tot-row"><span>Discount</span><span class="v">-' + Utils.esc(Utils.money(t.discountAmount, inv.currency)) + '</span></div>' : '') +
            (usd
              ? (inv.taxMode === 'sales_tax' ? '<div class="a4-tot-row"><span>Sales Tax (' + inv.taxRate + '%)</span><span class="v">' + Utils.esc(Utils.money(t.salesTax, inv.currency)) + '</span></div>' : '')
              : (inv.taxMode === 'cgst_sgst'
                ? '<div class="a4-tot-row"><span>CGST (' + (inv.taxRate / 2) + '%)</span><span class="v">' + Utils.esc(Utils.money(t.cgst, inv.currency)) + '</span></div>' +
                  '<div class="a4-tot-row"><span>SGST (' + (inv.taxRate / 2) + '%)</span><span class="v">' + Utils.esc(Utils.money(t.sgst, inv.currency)) + '</span></div>'
                : '<div class="a4-tot-row"><span>IGST (' + inv.taxRate + '%)</span><span class="v">' + Utils.esc(Utils.money(t.igst, inv.currency)) + '</span></div>')) +
            '<div class="a4-tot-grand"><span class="l">Total Payable</span><span class="v">' + Utils.esc(Utils.money(t.grandTotal, inv.currency)) + '</span></div>' +
          '</div>' +
        '</div>' +
        (inv.showSig
          ? '<div class="a4-sign-row"><div class="a4-sign-box">' +
              (inv.signatureDataUrl ? '<img src="' + Utils.esc(inv.signatureDataUrl) + '" class="a4-sign-img" alt="Signature" />' : '') +
              '<div class="a4-sign-line">' + Utils.esc(inv.signatoryLabel) + '</div>' +
            '</div></div>'
          : '') +
        (!usd && inv.qr.enabled
          ? '<div class="a4-qr-card" style="left:52px;top:904px">' +
              '<div id="tpl-modal-qr-svg" class="a4-qr-svg" style="width:104px;height:104px"><div class="a4-qr-placeholder">sample@upi</div></div>' +
              '<div class="a4-qr-cap" style="max-width:104px">Scan to pay via UPI</div>' +
              '<div class="a4-qr-amt">' + Utils.esc(Utils.money(t.grandTotal, inv.currency)) + '</div>' +
            '</div>'
          : '') +
      '</article>';

    const dispName = getTemplateDisplayName(tpl);
    const dispDesc = getTemplateDisplayDesc(tpl);
    UI.openModal({
      title: dispName + ' (' + (idx + 1) + '/' + TEMPLATES.length + ')',
      size: 'tpl-xl',
      bodyHtml:
        '<div class="tpl-modal-meta">' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
            (tpl.tier === 'premium' ? '<span class="tpl-tier-tag">Premium</span>' : '') +
            (!s.companyName ? '<span class="demo-preview-tag">Sample Data Preview</span>' : '') +
          '</div>' +
          '<span>' + Utils.esc(dispDesc) + '</span>' +
        '</div>' +
        '<div class="tpl-modal-stage" id="tpl-modal-stage">' +
          '<div class="a4-outer-box" id="tpl-modal-outer">' +
            '<div class="a4-scale-frame" id="tpl-modal-frame">' + sheetHtml + '</div>' +
          '</div>' +
        '</div>',
      footHtml:
        '<div class="tpl-modal-foot-wrap">' +
          '<div class="tpl-modal-nav">' +
            '<button type="button" class="btn btn-secondary btn-sm" id="tpl-prev-btn">← Prev</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" id="tpl-next-btn">Next →</button>' +
          '</div>' +
          '<div class="tpl-modal-actions">' +
            '<button type="button" class="btn ' + (selected ? 'btn-mint' : 'btn-primary') + ' btn-sm" id="tpl-modal-set">' + (selected ? 'Active Default' : 'Apply as Default') + '</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" id="tpl-modal-use">Use in New Invoice</button>' +
          '</div>' +
        '</div>',
    });

    requestAnimationFrame(() => {
      this.fitModalSheet();
      const qrBox = document.getElementById('tpl-modal-qr-svg');
      if (qrBox && window.__MintQR && !usd && inv.qr.enabled) {
        const uri = Calc.upiUri(inv.qr, inv.businessName, t.grandTotal, inv.invoiceNumber);
        if (uri) {
          window.__MintQR.toString(uri, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#222222', light: '#FFFFFF' } }, (err, svg) => {
            if (!err && svg && qrBox) qrBox.innerHTML = svg;
          });
        }
      }
    });

    document.getElementById('tpl-prev-btn').onclick = () => this.openPreview(prevTpl.id);
    document.getElementById('tpl-next-btn').onclick = () => this.openPreview(nextTpl.id);
    document.getElementById('tpl-modal-set').onclick = () => {
      state.data.settings.template = tpl.id;
      Storage.save();
      this.render();
      this.openPreview(tpl.id);
      UI.toast('Default template set to ' + dispName);
    };
    document.getElementById('tpl-modal-use').onclick = () => {
      state.data.settings.template = tpl.id;
      Storage.save();
      UI.closeModal();
      createNewInvoice();
    };
  },
  render() {
    applyCurrencyModeUi();
    const s = state.data.settings;
    const grid = document.getElementById('templates-grid');
    if (grid) {
      grid.innerHTML = TEMPLATES.map((tpl) => this.renderCard(tpl, s.template === tpl.id)).join('');
    }
  },
};


export function initTemplatesEvents() {
  // Templates events
  document.getElementById('view-templates').addEventListener('click', (e) => {
    const viewBtn = e.target.closest('[data-view-tpl]');
    if (viewBtn) {
      Templates.openPreview(viewBtn.getAttribute('data-view-tpl'));
      return;
    }
    const set = e.target.closest('[data-set-tpl]');
    if (set) {
      state.data.settings.template = set.getAttribute('data-set-tpl');
      Storage.save();
      Templates.render();
      UI.toast('Default template updated');
      return;
    }
    const tr = e.target.closest('[data-try-tpl]');
    if (tr) {
      state.data.settings.template = tr.getAttribute('data-try-tpl');
      Storage.save();
      createNewInvoice();
    }
  });
  document.getElementById('view-templates').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const stage = e.target.closest('.tpl-preview-stage[data-view-tpl]');
    if (stage) {
      e.preventDefault();
      Templates.openPreview(stage.getAttribute('data-view-tpl'));
    }
  });
  window.addEventListener('resize', () => {
    if (document.getElementById('tpl-modal-stage')) Templates.fitModalSheet();
  });
}
