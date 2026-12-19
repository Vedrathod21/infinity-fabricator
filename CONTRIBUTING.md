# Contributing Guidelines

Thank you for your interest in contributing to **Infinity Fabricator (Cloud Dynasty)**!

## How to Contribute

1. Fork the repository.
2. Clone your fork:
   ```bash
   git clone https://github.com/<your-username>/infinity-fabricator.git
   cd infinity-fabricator
   ```
3. Create a new branch:
   ```bash
   git checkout -b feature/your-feature-name
   ```
4. Make your changes.
5. Test your changes:
   ```bash
   npm run lint
   npm run build
   npm test
   ```
6. Commit your changes with a clear, descriptive message.
7. Open a Pull Request against the main repository.

## Code Guidelines

- Write clean and readable code.
- Follow existing coding conventions (TypeScript strict mode, modular `src/lib/` engines, React functional components, Cloud Dynasty design tokens).
- Add comments where necessary.
- Update documentation (`README.md`, `FAQ.md`, or `docs/`) when needed.
- Never commit API keys, secrets, or unverified claims about physical certification or FEA results.
- Test before submitting changes (`npm run lint`, `npm run build`, and `npm test`).

## Reporting Issues

Use GitHub Issues and the [Bug Report Template](./.github/ISSUE_TEMPLATE/bug_report.md) to report bugs or suggest features.

Thank you for helping improve this project!
