const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'components', 'learning-catalogue.js'),
  'utf8',
);

test('course catalogue previews ten courses by default and lets visitors expand the full filtered list', () => {
  assert.match(source, /useState\(false\);/);
  assert.match(source, /filteredCourses\.slice\(0, 10\)/);
  assert.match(source, /filteredCourses\.length > 10/);
  assert.match(source, /View all courses/);
  assert.match(source, /Show fewer courses/);
  assert.match(source, /aria-expanded=\{showAllCourses\}/);
  assert.match(source, /visibleCourses\.map\(\(course\)/);
});
