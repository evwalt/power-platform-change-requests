trigger GuardChangeRequestRelease on Change_Request__c (before insert, before update) {
    for (Change_Request__c request : Trigger.new) {
        Change_Request__c previous = Trigger.isUpdate ? Trigger.oldMap.get(request.Id) : null;
        if (String.isBlank(request.Problem__c)) {
            request.Problem__c.addError('Enter the problem and reproduction steps.');
        }
        if (request.Stage__c == 'Released') {
            if (previous == null || (previous.Stage__c != 'Ready for UAT' && previous.Stage__c != 'Released')) {
                request.Stage__c.addError('Complete the UAT handoff before releasing.');
            } else if (!request.UAT_Accepted__c || String.isBlank(request.Release_Reference__c)) {
                request.Stage__c.addError('Record program UAT acceptance and a release reference.');
            }
        } else if (previous != null && previous.Stage__c == 'Released') {
            request.Stage__c.addError('Open a new request for follow-up work.');
        } else if (previous != null && previous.Stage__c == 'Ready for UAT' && request.Stage__c != 'Ready for UAT') {
            request.UAT_Accepted__c = false;
        }
    }
}
