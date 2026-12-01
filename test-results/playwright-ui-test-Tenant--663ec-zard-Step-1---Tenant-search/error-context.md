# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: playwright-ui-test.test.ts >> Tenant Lifecycle UI Tests >> Tenant onboarding wizard Step 1 - Tenant search
- Location: playwright-ui-test.test.ts:72:3

# Error details

```
Error: page.waitForSelector: Target page, context or browser has been closed
Call log:
  - waiting for locator('#email') to be visible

```

```
Error: browserContext.close: Target page, context or browser has been closed
```