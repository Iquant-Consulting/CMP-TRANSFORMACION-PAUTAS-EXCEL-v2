const fs = require('fs');
const ExcelJS = require('exceljs');
const path = require('path');

async function processExcelToXML(excelFileName, folderPath) {
  const workbook = new ExcelJS.Workbook();
  const fullPath = path.join(folderPath, excelFileName);
  await workbook.xlsx.readFile(fullPath);

//   const worksheet = workbook.worksheets[0];
//   const headers = [];
//   const rowsData = [];

//   worksheet.eachRow((row, rowIndex) => {
//     const values = row.values.slice(1); // descarta primer índice (vacío)

//     if (rowIndex === 1) {
//       headers.push(...values);
//     } else {
//       const rowObject = {};
//       headers.forEach((header, i) => {
//         rowObject[header] = values[i] !== undefined ? values[i] : '';
//       });
//       rowsData.push(rowObject);
//     }
//   });

//   return rowsData; // Esto será insertado como `<item>` por quien llama


  let templateXml = fs.readFileSync(path.join(__dirname, 'baseTemplate.xml'), 'utf8');

  const nombreBase = excelFileName.replace('.xlsx', '');
  const nuevaRuta = `${nombreBase}/${nombreBase}`;

  // Reemplazos específicos
  templateXml = templateXml
    .replace(/<xh:title>.*?<\/xh:title>/, `<xh:title>${nombreBase}</xh:title>`)
    .replace(/<application-name>.*?<\/application-name>/, `<application-name>${nombreBase}</application-name>`)
    .replace(/<form-name>.*?<\/form-name>/, `<form-name>${nombreBase}</form-name>`)
    .replace(/<title xml:lang="en">.*?<\/title>/, `<title xml:lang="en">${nombreBase}</title>`)
    .replace(/<title xml:lang="es">.*?<\/title>/, `<title xml:lang="es">${nombreBase}</title>`)
    .replace(/mantenimiento\/man_prev_electrico/g, nuevaRuta)
    .replace(/\/fr\/service\/persistence\/crud\/.*?\/form\//g, `/fr/service/persistence/crud/${nuevaRuta}/form/`);

  return templateXml;

}

module.exports = { processExcelToXML };
