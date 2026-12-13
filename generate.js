const axios = require('axios');
const ical = require('ical-generator').default;
const fs = require('fs');

const INTAKE = 'APD3F2611CS(CYB)'; // keep your intake code here
const GROUPING = 'G4';  // keep your grouping here

// Modules to skip (electives you didn't choose)
const EXCLUDED_MODULES = ['CT101-3-3-IOT'];

const TIMETABLE_URL = 'https://s3-ap-southeast-1.amazonaws.com/open-ws/weektimetable';

function parseApuDateTime(dateStr, timeStr) {
  if (timeStr && timeStr.includes('T')) {
    return new Date(timeStr);
  }
  const cleanDate = dateStr.split('T')[0];
  const cleanTime = timeStr.length === 7 ? `0${timeStr}` : timeStr;
  return new Date(`${cleanDate}T${cleanTime}+08:00`);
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

  const calendar = ical({
    name: 'APU Timetable',
    timezone: 'Asia/Kuala_Lumpur'
  });

  myClasses.forEach(cls => {
    const startTime = parseApuDateTime(cls.DATESTAMP_ISO, cls.TIME_FROM_ISO || cls.TIME_FROM);
    const endTime = parseApuDateTime(cls.DATESTAMP_ISO, cls.TIME_TO_ISO || cls.TIME_TO);

    calendar.createEvent({
      id: `${cls.MODID}-${cls.DATESTAMP_ISO}-${cls.TIME_FROM_ISO || cls.TIME_FROM}@apu`,
      start: startTime,
      end: endTime,
      summary: `${cls.MODULE_NAME || cls.MODID} (${cls.MODID})`,
      location: `${cls.ROOM} - ${cls.LOCATION}`,
      description: `Lecturer: ${cls.NAME}\nGrouping: ${cls.GROUPING}`
    });
  });

  fs.writeFileSync('timetable.ics', calendar.toString());
  console.log(`Done! Saved ${myClasses.length} classes to timetable.ics`);
}

buildCalendar().catch(err => console.error('Error:', err));
