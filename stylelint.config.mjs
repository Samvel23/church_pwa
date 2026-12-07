const stylelintConfig = {
  extends: ["stylelint-config-standard-scss"],
  rules: {
    "unit-disallowed-list": ["px"],
    "color-no-hex": true,
    "declaration-no-important": true,
    "max-nesting-depth": 2,
    "custom-property-empty-line-before": null,
    "scss/dollar-variable-empty-line-before": null,
  },
  overrides: [
    {
      files: ["src/styles/_tokens.scss", "src/styles/_functions.scss"],
      rules: {
        "unit-disallowed-list": null,
        "color-no-hex": null,
      },
    },
  ],
};

export default stylelintConfig;
