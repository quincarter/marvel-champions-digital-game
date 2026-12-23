# mc-account-add-method

One step of adding a Google, Discord or email sign-in: what to do or what happened, buttons that confirm with a way the
account already has, or one field (address or code) with its send button, then Cancel or Close. What is typed lives in
the page's state and is never logged, stored or put in the address bar.

- **Property** `model: AccountAddMethodModel`.
- **Events** `mc-account`: `method-confirm-with`, `method-input`, `method-submit`, `method-new-code`
  (once a code has expired), `method-add` (Try again),
  `method-open-site` (installed apps) and `method-cancel`.
- **Slots and parts** none.
