# mc-account-methods

The account's ways to sign in on the signed-in Account page: each method with Remove (or why it can't be removed), then
the buttons that add one, or the add step under way (`mc-account-add-method`).

- **Property** `model: AccountMethodsModel` (`../shared/account-methods.types.ts`), built by
  `scenes/account/methods-model.ts`. The page draws no element while there is nothing to say.
- **Events** `mc-account`: `methods-retry`, `method-remove` (the page asks first), `method-add`, and the add step's.
- **Getter** `step`: the add step's element.
- **Slots and parts** none.
