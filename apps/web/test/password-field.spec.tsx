import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import { PasswordField } from '../src/components/password-field';

/** Envoltorio porque el componente es controlado. */
function Harness({ initial = '' }: { initial?: string }): React.ReactElement {
  const [value, setValue] = useState(initial);
  return (
    <PasswordField
      id="password"
      label="Contraseña"
      value={value}
      onChange={setValue}
      autoComplete="current-password"
      hint="Mínimo 8 caracteres."
    />
  );
}

function passwordInput(): HTMLInputElement {
  return document.getElementById('password') as HTMLInputElement;
}

describe('PasswordField', () => {
  it('empieza oculto y el botón lo muestra y lo vuelve a ocultar', () => {
    render(<Harness initial="Secreta1" />);

    expect(passwordInput().type).toBe('password');

    const toggle = screen.getByRole('button', { name: 'Mostrar contraseña' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(toggle);
    expect(passwordInput().type).toBe('text');
    expect(
      screen.getByRole('button', { name: 'Ocultar contraseña' }).getAttribute('aria-pressed'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(passwordInput().type).toBe('password');
  });

  it('escribe el valor sin perder el texto al alternar la visibilidad', () => {
    render(<Harness />);

    fireEvent.change(passwordInput(), { target: { value: 'OtraClave9' } });
    expect(passwordInput().value).toBe('OtraClave9');

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(passwordInput().value).toBe('OtraClave9');
  });

  it('asocia la ayuda con aria-describedby y no envía el formulario', () => {
    render(
      <form onSubmit={(event) => event.preventDefault()}>
        <Harness />
      </form>,
    );

    const input = passwordInput();
    expect(input.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(input.getAttribute('aria-describedby')!)?.textContent).toContain(
      'Mínimo 8 caracteres',
    );

    const toggle = screen.getByRole('button', { name: 'Mostrar contraseña' });
    expect((toggle as HTMLButtonElement).type).toBe('button');
  });
});
