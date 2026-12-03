const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('public checkout uses a dedicated form with separated field groups and the Pay action', () => {
  const component = fs.readFileSync(
    path.join(root, 'components', 'learning-catalogue.js'),
    'utf8',
  );
  const css = fs.readFileSync(
    path.join(root, 'components', 'learning-catalogue.css'),
    'utf8',
  );

  assert.match(component, /className="checkout-form"/);
  assert.match(component, /className="checkout-mode-options__choices"/);
  assert.match(component, /className="checkout-field-grid"/);
  assert.match(component, /className="checkout-field"/);
  assert.match(component, /className="checkout-actions"/);
  assert.match(component, /busy \? 'Processing…' : 'Pay'/);
  assert.doesNotMatch(component, /Submit for review/);

  assert.match(css, /\.catalogue-order-dialog \.checkout-form\s*\{[\s\S]*?display:\s*grid/);
  assert.match(css, /\.checkout-mode-options__choices\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2/);
  assert.match(css, /\.checkout-field-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2/);
  assert.match(css, /@media \(max-width:\s*640px\)[\s\S]*?\.checkout-mode-options__choices,[\s\S]*?\.checkout-field-grid\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)/);
  assert.match(css, /\.catalogue-order-dialog \.checkout-field input:not\(\[type="file"\]\)\s*\{[\s\S]*?width:\s*100%[\s\S]*?min-width:\s*0/);
  assert.match(css, /\.catalogue-order-backdrop\s*\{[\s\S]*?overflow-y:\s*auto/);
});
