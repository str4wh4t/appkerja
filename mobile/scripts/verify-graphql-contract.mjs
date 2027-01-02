#!/usr/bin/env bun
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, '../..');
const requireFromBe = createRequire(join(repoRoot, 'web-be/package.json'));

/** @type {typeof import('graphql')} */
const {
  buildSchema,
  isInputObjectType,
  isObjectType,
  parse,
  validate,
} = requireFromBe('graphql');

const backendSchemaPath = join(repoRoot, 'web-be/src/schema.gql');
const mobileGraphqlDir = join(
  repoRoot,
  'mobile/shared/src/commonMain/graphql',
);
const mobileSchemaPath = join(mobileGraphqlDir, 'schema.graphqls');

const backendSchema = buildSchema(readFileSync(backendSchemaPath, 'utf8'));
const mobileSchema = buildSchema(readFileSync(mobileSchemaPath, 'utf8'));

const errors = [];

// 1. Validate every mobile .graphql operation document against BOTH mobile subset and backend schema.
const operationFiles = readdirSync(mobileGraphqlDir)
  .filter((name) => name.endsWith('.graphql'))
  .sort();

if (operationFiles.length === 0) {
  errors.push(`No .graphql operation files found in ${mobileGraphqlDir}`);
}

for (const file of operationFiles) {
  const fullPath = join(mobileGraphqlDir, file);
  const document = parse(readFileSync(fullPath, 'utf8'));

  for (const err of validate(mobileSchema, document)) {
    errors.push(`[mobile schema] ${file}: ${err.message}`);
  }
  for (const err of validate(backendSchema, document)) {
    errors.push(`[backend schema] ${file}: ${err.message}`);
  }
}

// 2. Verify every custom type/input/field declared in mobile's schema.graphqls matches web-be/src/schema.gql.
const mobileTypeMap = mobileSchema.getTypeMap();
const backendTypeMap = backendSchema.getTypeMap();

for (const [typeName, mobileType] of Object.entries(mobileTypeMap)) {
  if (typeName.startsWith('__')) continue;
  const backendType = backendTypeMap[typeName];
  if (!backendType) {
    errors.push(
      `[subset mismatch] Type "${typeName}" exists in mobile schema.graphqls but not in web-be/src/schema.gql`,
    );
    continue;
  }

  if (isObjectType(mobileType)) {
    if (!isObjectType(backendType)) {
      errors.push(
        `[subset mismatch] Type "${typeName}" is an object in mobile schema.graphqls but not in backend`,
      );
      continue;
    }
    const backendFields = backendType.getFields();
    for (const [fieldName, mobileField] of Object.entries(
      mobileType.getFields(),
    )) {
      const backendField = backendFields[fieldName];
      if (!backendField) {
        errors.push(
          `[subset mismatch] Field "${typeName}.${fieldName}" does not exist in web-be/src/schema.gql`,
        );
        continue;
      }
      if (mobileField.type.toString() !== backendField.type.toString()) {
        errors.push(
          `[subset mismatch] Field "${typeName}.${fieldName}" type is "${mobileField.type}" in mobile but "${backendField.type}" in backend`,
        );
      }
      const backendArgs = new Map(
        backendField.args.map((arg) => [arg.name, arg]),
      );
      for (const mobileArg of mobileField.args) {
        const backendArg = backendArgs.get(mobileArg.name);
        if (!backendArg) {
          errors.push(
            `[subset mismatch] Argument "${typeName}.${fieldName}(${mobileArg.name})" does not exist in backend`,
          );
          continue;
        }
        if (mobileArg.type.toString() !== backendArg.type.toString()) {
          errors.push(
            `[subset mismatch] Argument "${typeName}.${fieldName}(${mobileArg.name})" type is "${mobileArg.type}" in mobile but "${backendArg.type}" in backend`,
          );
        }
      }
    }
  } else if (isInputObjectType(mobileType)) {
    if (!isInputObjectType(backendType)) {
      errors.push(
        `[subset mismatch] Input "${typeName}" is an input object in mobile schema.graphqls but not in backend`,
      );
      continue;
    }
    const backendFields = backendType.getFields();
    for (const [fieldName, mobileField] of Object.entries(
      mobileType.getFields(),
    )) {
      const backendField = backendFields[fieldName];
      if (!backendField) {
        errors.push(
          `[subset mismatch] Input field "${typeName}.${fieldName}" does not exist in web-be/src/schema.gql`,
        );
        continue;
      }
      if (mobileField.type.toString() !== backendField.type.toString()) {
        errors.push(
          `[subset mismatch] Input field "${typeName}.${fieldName}" type is "${mobileField.type}" in mobile but "${backendField.type}" in backend`,
        );
      }
    }
  }
}

if (errors.length > 0) {
  console.error('Mobile GraphQL contract verification FAILED:\n');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `OK: ${operationFiles.length} mobile GraphQL operation file(s) and subset schema match web-be/src/schema.gql.`,
);
