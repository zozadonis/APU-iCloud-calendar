const axios = require('axios');
const ical = require('ical-generator').default;
const fs = require('fs');

const INTAKE = 'APD3F2611CS(CYB)'; // keep your intake code here
const GROUPING = 'G4';  // keep your grouping here

const EXCLUDED_MODULES = ['CT101-3-3-IOT'];
const TIMETABLE_URL = 'https://s3-ap-southeast-1.amazonaws.com/open-ws/weektimetable';

function parseLocalWallTime(dateStr, timeStr) {
  // Extract YYYY-MM-DD and HH:MM:SS directly as local wall-clock time
  const cleanDate = (timeStr && timeStr.includes('T') ? timeStr.split('T')[0] : dateStr.split('T')[0]);
  const rawTime = (timeStr && timeStr.includes('T') ? timeStr.split('T')[1].slice(0, 8) : timeStr);
  const cleanTime = rawTime.length === 7 ? `0${rawTime}` : rawTime;
  return `${cleanDate}T${cleanTime}`;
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
