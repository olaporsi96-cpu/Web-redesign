const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'components', 'learning-catalogue.js'),
  'utf8',
);

test('signed-in student checkout submits the uploaded receipt path', () => {
  assert.match(
    source,
    /submitCourseOrder\(selectedCourse,\s*reference\.trim\(\),\s*upload\.path\)/,
  );
  assert.doesNotMatch(
    source,
    /submitCourseOrder\(selectedCourse,\s*reference\.trim\(\),\s*path\)/,
  );
});
