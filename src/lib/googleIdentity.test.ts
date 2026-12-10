import { describe, expect, it } from 'vitest';
import { GoogleAuthError, isSilentAuthFailure } from './googleIdentity';

describe('googleIdentity', () => {
  it('clasifica los fallos esperados de la autoconexión silenciosa', () => {
    expect(
      isSilentAuthFailure(
        new GoogleAuthError(
          'interaction_required',
          'Google necesita interacción.',
        ),
      ),
    ).toBe(true);

    expect(
      isSilentAuthFailure(
        new GoogleAuthError('popup_failed_to_open', 'Popup bloqueado.'),
      ),
    ).toBe(true);

    expect(
      isSilentAuthFailure(
        new GoogleAuthError('invalid_client', 'Client ID no válido.'),
      ),
    ).toBe(false);

    expect(isSilentAuthFailure(new Error('otro error'))).toBe(false);
  });
});
