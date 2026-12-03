const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('Email Admissions CTA opens the website contact form', () => {
  const page = fs.readFileSync(path.join(root, 'app', 'admissions', 'page.js'), 'utf8');
  assert.match(page, /<ContactPageLink className="btn btn-primary">Email Admissions<\/ContactPageLink>/);
});

test('JSS and SSS curriculum requests open the website contact form', () => {
  const page = fs.readFileSync(path.join(root, 'app', 'academics', 'page.js'), 'utf8');
  assert.match(page, /<ContactPageLink className="text-link">Contact Adebola College<\/ContactPageLink>/);
  assert.match(page, /<ContactPageLink className="text-link">\s*Request curriculum information/);
  assert.doesNotMatch(page, /ContactEmailLink|mailto:/);
});

test('contact page CTA component always targets the internal Contact Us route', () => {
  const component = fs.readFileSync(path.join(root, 'components', 'contact-page-link.js'), 'utf8');
  assert.match(component, /import Link from 'next\/link'/);
  assert.match(component, /<Link href="\/contact-us"/);
  assert.doesNotMatch(component, /mailto:/);
});
