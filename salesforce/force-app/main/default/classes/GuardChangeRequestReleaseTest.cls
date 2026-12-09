@IsTest
private class GuardChangeRequestReleaseTest {
    @IsTest
    static void rejectsBypassAndAllowsAnEvidencedReleaseInBulk() {
        Change_Request__c valid = new Change_Request__c(
            Name = 'Ready to release', Problem__c = 'Incorrect report totals', Stage__c = 'Ready for UAT'
        );
        Change_Request__c noSignoff = new Change_Request__c(
            Name = 'Missing acceptance', Problem__c = 'Incorrect report totals', Stage__c = 'Ready for UAT'
        );
        Change_Request__c skipsUat = new Change_Request__c(
            Name = 'Skipped signoff', Problem__c = 'Incorrect report totals', Stage__c = 'Triage'
        );
        insert new List<Change_Request__c>{ valid, noSignoff, skipsUat };

        for (Change_Request__c request : new List<Change_Request__c>{ valid, noSignoff, skipsUat }) {
            request.Stage__c = 'Released';
            request.Release_Reference__c = '2026.12.1';
        }
        valid.UAT_Accepted__c = true;
        skipsUat.UAT_Accepted__c = true;

        Test.startTest();
        List<Database.SaveResult> results = Database.update(
            new List<Change_Request__c>{ valid, noSignoff, skipsUat }, false
        );
        Test.stopTest();

        System.assert(results[0].isSuccess());
        System.assertEquals('Record program UAT acceptance and a release reference.', results[1].getErrors()[0].getMessage());
        System.assertEquals('Complete the UAT handoff before releasing.', results[2].getErrors()[0].getMessage());
    }

    @IsTest
    static void requiresFreshAcceptanceAfterRework() {
        Change_Request__c request = new Change_Request__c(
            Name = 'Returned for rework', Problem__c = 'Incorrect report totals',
            Stage__c = 'Ready for UAT', UAT_Accepted__c = true, Release_Reference__c = '2026.12.1'
        );
        insert request;

        request.Stage__c = 'In progress';
        update request;
        Id requestId = request.Id;
        request = [
            SELECT Stage__c, UAT_Accepted__c FROM Change_Request__c WHERE Id = :requestId
        ];
        System.assertEquals(false, request.UAT_Accepted__c);

        request.Stage__c = 'Ready for UAT';
        update request;
        request.Stage__c = 'Released';
        Database.SaveResult release = Database.update(request, false);
        System.assertEquals(false, release.isSuccess());
        System.assertEquals('Record program UAT acceptance and a release reference.', release.getErrors()[0].getMessage());

        request.UAT_Accepted__c = true;
        update request;
        System.assertEquals('Released', [SELECT Stage__c FROM Change_Request__c WHERE Id = :requestId].Stage__c);
    }
}
