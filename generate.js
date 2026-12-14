const axios = require('axios');
const ical = require('ical-generator').default;
const fs = require('fs');

const INTAKE = 'APD3F2611CS(CYB)'; // keep your intake code here
const GROUPING = 'G4';  // keep your grouping here

const EXCLUDED_MODULES = ['CT101-3-3-IOT'];
const TIMETABLE_URL = 'https://s3-ap-southeast-1.amazonaws.com/open-ws/weektimetable';

function parseLocalWallTime(dateStr, timeStr) {
  const source = timeStr && timeStr.includes('T') ? timeStr : `${dateStr.split('T')[0]}T${timeStr}`;
  const normalized = /([zZ]|[+-]\d{2}:?\d{2})$/.test(source) ? source : `${source}Z`;
  const d = new Date(normalized);

  if (Number.isNaN(d.getTime())) {
    const cleanDate = dateStr.split('T')[0];
    const cleanTime = timeStr.length === 7 ? `0${timeStr}` : timeStr;
    return `${cleanDate}T${cleanTime}`;
  }

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(d);

  const get = type => parts.find(p => p.type === type).value;
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}:${get('second')}`;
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

  // Omit calendar timezone so events render as exact Malaysia local wall time
  const calendar = ical({
    name: 'APU Timetable'
  });

  myClasses.forEach(cls => {
    const startTime = parseLocalWallTime(cls.DATESTAMP_ISO, cls.TIME_FROM_ISO || cls.TIME_FROM);
    const endTime = parseLocalWallTime(cls.DATESTAMP_ISO, cls.TIME_TO_ISO || cls.TIME_TO);

    calendar.createEvent({
      id: `${cls.MODID}-${cls.DATESTAMP_ISO}-${cls.TIME_FROM_ISO || cls.TIME_FROM}@apu`,
      start: startTime,
      end: endTime,
      floating: true,
      summary: `${cls.MODULE_NAME || cls.MODID} (${cls.MODID})`,
      location: `${cls.ROOM} - ${cls.LOCATION}`,
      description: `Lecturer: ${cls.NAME}\nGrouping: ${cls.GROUPING}`
    });
  });

  fs.writeFileSync('timetable.ics', calendar.toString());
  console.log(`Done! Saved ${myClasses.length} classes to timetable.ics`);
}

buildCalendar().catch(err => console.error('Error:', err));
