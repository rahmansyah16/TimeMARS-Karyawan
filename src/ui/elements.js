/* Elements of the main camera screen and the settings sheet, looked up once. */
import { $ } from '../core/dom.js';

export const el = {
  stage: $('#stage'), frame: $('#frame'), backdrop: $('#backdrop'), video: $('#video'), overlay: $('#overlay'),
  noCam: $('#noCam'), flip: $('#flipBtn'), flash: $('#flash'), busy: $('#busy'), tip: $('#tip'),
  locChip: $('#locChip'), locText: $('#locText'),
  strip: $('#tplStrip'), thumbBtn: $('#thumbBtn'), thumbImg: $('#thumbImg'), thumbCount: $('#thumbCount'),
  shutter: $('#shutter'), galBtn: $('#galBtn'), camInput: $('#camInput'), galInput: $('#galInput'), logoInput: $('#logoInput'),
  sheet: $('#settings'), viewer: $('#viewer'), vImg: $('#vImg'), vCount: $('#vCount'), vMeta: $('#vMeta'),
  vPrev: $('#vPrev'), vNext: $('#vNext'), vSave: $('#vSave'), vShare: $('#vShare'), vDel: $('#vDel'), vTip: $('#vTip'),
  studio: $('#studio'), editor: $('#editor'), crop: $('#crop'),
  f: {
    petugas: $('#f_petugas'), note: $('#f_note'), instansi: $('#f_instansi'),
    address: $('#f_address'), lat: $('#f_lat'), lng: $('#f_lng'), placeName: $('#f_placeName'), scale: $('#f_scale'),
    date: $('#f_date'), time: $('#f_time')
  }
};
