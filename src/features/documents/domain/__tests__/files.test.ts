import { downloadName, fileType, kindText, nameFromFile, sizeText, whyNot } from '../files';
import { documentInputSchema } from '../schema';

it('knows a file by its extension, or by what the phone says', () => {
  expect(fileType('Scan.PDF')).toBe('application/pdf');
  expect(fileType('photo.jpg', 'image/jpg')).toBe('image/jpeg');
  expect(fileType('IMG_1', 'image/heic')).toBe('image/heic');
  expect(fileType('run.exe', 'application/octet-stream')).toBeNull();
  expect(whyNot({ type: null, size: 5 })).toMatch(/^Use a PDF/);
  expect(whyNot({ type: 'application/pdf', size: 5 })).toBeNull();
});

it('writes sizes, kinds and names plainly', () => {
  expect([sizeText(500), sizeText(2048), sizeText(2.4 * 1024 * 1024)]).toEqual([
    '500 bytes',
    '2 KB',
    '2.4 MB',
  ]);
  expect(kindText('application/pdf')).toBe('PDF');
  expect(kindText('image/png')).toBe('Photo');
  expect(kindText(fileType('a.docx')!)).toBe('Word');
  expect(kindText(fileType('a.xlsx')!)).toBe('Excel');
  expect(nameFromFile('citizenship_front.jpg')).toBe('citizenship front');
  expect(downloadName('Rent 2026/27: "home"', 'x.PDF')).toBe('Rent 2026 27 home.pdf');
  expect(downloadName('///', 'x')).toBe('Document');
});

it('keeps academic details only for academic documents', () => {
  const input = { name: 'Marks', institution: 'TU', remind: true };
  expect(documentInputSchema.parse({ ...input, category: 'academic' }).institution).toBe('TU');
  const misc = documentInputSchema.parse(input);
  expect(misc.institution).toBeNull();
  expect(misc.remind).toBe(0);
});
