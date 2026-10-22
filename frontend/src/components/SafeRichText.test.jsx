import { render, screen } from '@testing-library/react';
import SafeRichText from './SafeRichText.jsx';

describe('SafeRichText', () => {
  it('keeps supported formatting and escapes hostile markup', () => {
    render(<SafeRichText>{'**Hello**\n<img src=x onerror=alert(1)>'}</SafeRichText>);
    expect(screen.getByText('Hello').tagName).toBe('STRONG');
    expect(document.querySelector('img')).toBeNull();
    expect(document.querySelector('[onerror]')).toBeNull();
  });
});
