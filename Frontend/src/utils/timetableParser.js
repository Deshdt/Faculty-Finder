import * as XLSX from 'xlsx';

// Expected CSV/Excel format:
// Faculty Name | Day | Start Time | End Time | Location | Activity | Type
// Dr. Anil Sharma | Monday | 09:00 | 10:00 | Room 301 | Data Structures Lecture | lecture

export const parseTimetableFile = async (file) => {
  const fileExtension = file.name.split('.').pop().toLowerCase();
  
  try {
    let data;
    
    if (fileExtension === 'csv') {
      data = await parseCSV(file);
    } else if (fileExtension === 'xlsx' || fileExtension === 'xls') {
      data = await parseExcel(file);
    } else {
      throw new Error('Unsupported file format. Please use CSV or Excel files.');
    }
    
    return validateAndProcessData(data);
  } catch (error) {
    throw new Error(`Error parsing file: ${error.message}`);
  }
};

const parseCSV = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target.result;
        const lines = text.split('\n').filter(line => line.trim());
        const headers = lines[0].split(',').map(h => h.trim());
        const data = [];
        
        for (let i = 1; i < lines.length; i++) {
          const values = lines[i].split(',').map(v => v.trim());
          if (values.length === headers.length) {
            const row = {};
            headers.forEach((header, index) => {
              row[header] = values[index];
            });
            data.push(row);
          }
        }
        resolve(data);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = reject;
    reader.readAsText(file);
  });
};

const parseExcel = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(firstSheet);
        resolve(jsonData);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
};

const validateAndProcessData = (data) => {
  if (!data || data.length === 0) {
    throw new Error('No data found in the file');
  }
  
  const processedData = [];
  const errors = [];
  const facultyMap = {};
  
  // Group data by faculty
  data.forEach((row, index) => {
    try {
      const facultyName = row['Faculty Name'] || row['faculty_name'] || row['FacultyName'];
      const day = row['Day'] || row['day'];
      const startTime = row['Start Time'] || row['start_time'] || row['StartTime'];
      const endTime = row['End Time'] || row['end_time'] || row['EndTime'];
      const location = row['Location'] || row['location'];
      const activity = row['Activity'] || row['activity'];
      const type = row['Type'] || row['type'] || 'lecture';
      
      if (!facultyName) {
        errors.push(`Row ${index + 1}: Faculty Name is required`);
        return;
      }
      
      if (!day || !startTime || !endTime) {
        errors.push(`Row ${index + 1}: Day, Start Time, and End Time are required`);
        return;
      }
      
      // Validate day
      const validDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      if (!validDays.includes(day)) {
        errors.push(`Row ${index + 1}: Invalid day "${day}". Must be one of: ${validDays.join(', ')}`);
        return;
      }
      
      // Validate time format
      const timeRegex = /^([0-1]?[0-9]|2[0-3]):([0-5][0-9])$/;
      if (!timeRegex.test(startTime) || !timeRegex.test(endTime)) {
        errors.push(`Row ${index + 1}: Invalid time format. Use HH:MM format`);
        return;
      }
      
      // Validate schedule type
      const validTypes = ['lecture', 'lab', 'office_hours', 'meeting', 'research'];
      const normalizedType = type.toLowerCase().replace(' ', '_');
      if (!validTypes.includes(normalizedType)) {
        errors.push(`Row ${index + 1}: Invalid type "${type}". Must be one of: ${validTypes.join(', ')}`);
        return;
      }
      
      const scheduleEntry = {
        day,
        startTime,
        endTime,
        location: location || '',
        activity: activity || '',
        type: normalizedType
      };
      
      if (!facultyMap[facultyName]) {
        facultyMap[facultyName] = [];
      }
      facultyMap[facultyName].push(scheduleEntry);
      
    } catch (error) {
      errors.push(`Row ${index + 1}: ${error.message}`);
    }
  });
  
  if (errors.length > 0) {
    throw new Error(`Validation errors:\n${errors.join('\n')}`);
  }
  
  return facultyMap;
};

export const generateSampleCSV = () => {
  const headers = ['Faculty Name', 'Day', 'Start Time', 'End Time', 'Location', 'Activity', 'Type'];
  const sampleData = [
    ['Dr. Anil Sharma', 'Monday', '09:00', '10:00', 'Room 301', 'Data Structures Lecture', 'lecture'],
    ['Dr. Anil Sharma', 'Monday', '10:00', '11:00', 'CE-101', 'Office Hours', 'office_hours'],
    ['Prof. Meera Joshi', 'Tuesday', '14:00', '15:30', 'Lab 3', 'DBMS Lab', 'lab'],
    ['Dr. Rajesh Kulkarni', 'Wednesday', '10:00', '11:00', 'Room 302', 'Computer Networks', 'lecture'],
  ];
  
  const csvContent = [headers, ...sampleData]
    .map(row => row.join(','))
    .join('\n');
  
  return csvContent;
};

export const downloadSampleCSV = () => {
  const csvContent = generateSampleCSV();
  const blob = new Blob([csvContent], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'sample_timetable.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
};
