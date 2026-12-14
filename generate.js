const axios = require('axios');
const fs = require('fs');

const INTAKE = 'YOUR_INTAKE_CODE'; // keep your intake code here
const GROUPING = 'YOUR_GROUPING';  // keep your grouping here

const EXCLUDED_MODULES = ['CT101-3-3-IOT'];
const TIMETABLE_URL = 'https://s3-ap-southeast-1.amazonaws.com/open-ws/weektimetable';

function toLocalIcsStamp(isoOrDate, fallbackTime) {
  // Prefer ISO string like "2026-11-30T09:00:00+08:00" so we keep the exact +08:00 wall time
  if (typeof isoOrDate === 'string' && isoOrDate.includes('T')) {
    const [datePart, rest] = isoOrDate.split('T');
    const timePart = rest.slice(0, 8).replace(/:/g, '');
    return `${datePart.replace(/-/g, '')}T${timePart}`;
  }

  const datePart = String(isoOrDate || '').split('T')[0].replace(/-/g, '');
  const cleanTime = String(fallbackTime || '00:00:00').slice(0, 8).replace(/:/g, '');
  const paddedTime = cleanTime.length === 5 ? `0${cleanTime}` : cleanTime;
  return `${datePart}T${paddedTime}`;
}

function escapeIcs(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

async function buildCalendar() {
  console.log('Fetching APU timetable...');
  const response = await axios.get(TIMETABLE_URL);
  const allClasses = response.data;

  const myClasses = allClasses.filter(item =>
    item.INTAKE === INTAKE &&
    (item.GROUPING === GROUPING || item.GROUPING === 'All') &&
    !EXCLUDED_MODULES.some(code => item.MODID.includes(code))
  );

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//APU Timetable//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:APU Timetable',
    'X-WR-TIMEZONE:Asia/Kuala_Lumpur'
  ];

  myClasses.forEach(cls => {
    const dtStart = toLocalIcsStamp(cls.TIME_FROM_ISO, cls.TIME_FROM);
    const dtEnd = toLocalIcsStamp(cls.TIME_TO_ISO, cls.TIME_TO);
    const uid = `${cls.MODID}-${dtStart}@apu`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${dtStart}`,
      `DTSTART;TZID=Asia/Kuala_Lumpur:${dtStart}`,
      `DTEND;TZID=Asia/Kuala_Lumpur:${dtEnd}`,
      `SUMMARY:${escapeIcs(`${cls.MODULE_NAME || cls.MODID} (${cls.MODID})`)}`,
      `LOCATION:${escapeIcs(`${cls.ROOM} - ${cls.LOCATION}`)}`,
      `DESCRIPTION:${escapeIcs(`Lecturer: ${cls.NAME}\nGrouping: ${cls.GROUPING}`)}`,
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  fs.writeFileSync('timetable.ics', lines.join('\r\n'));
  console.log(`Done! Saved ${myClasses.length} classes to timetable.ics`);
}

buildCalendar().catch(err => console.error('Error:', err));
