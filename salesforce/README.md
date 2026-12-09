# Salesforce source exercise

The optional DX project defines a Change Request custom object, four custom fields, and a before-insert/update Apex trigger focused on the release gate. The trigger rejects release when the prior stage skipped UAT, when acceptance or the release reference is missing, or when the request tries to reopen after release. Returning a request from Ready for UAT for rework clears its acceptance, so the next round needs fresh acceptance. `GuardChangeRequestReleaseTest` covers bulk updates and the rework cycle.

Run the metadata-format conversion from this directory. This check does not require a Salesforce org.

```sh
DEBUG=sf:change-tracker SF_DISABLE_TELEMETRY=true SF_DISABLE_AUTOUPDATE=true \
npm_config_cache="$PWD/../.local/npm-cache" npx --yes --package=@salesforce/cli@2.161.16 -- \
  sf project convert source --root-dir force-app --output-dir ../.local/salesforce-metadata --api-version 65.0
```

The conversion resolved the custom object, custom fields, trigger, and test class into Metadata API format. The trigger and test class also passed an offline syntax check with Apex Parser 5.3.0. The Salesforce runtime, Apex compilation on the org, and the test class still need a connected test environment.
