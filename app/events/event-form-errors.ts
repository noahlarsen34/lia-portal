export function getEventFormError(error: string | undefined) {
    switch (error) {
        case "missing-fields":
            return "Event name, date, and location are required.";
        case "name-too-long":
            return "The event name must be 200 characters or fewer.";
        case "description-too-long":
            return "The event description is too long.";
        case "invalid-time":
            return "The event end time must be after its start time.";
        case "invalid-event-date":
            return "Enter a valid event date.";
        case "update-failed":
            return "The event could not be updated. Please try again.";
        case "invalid-deadline":
            return "Enter a valid registration deadline on or before the event date.";
        case "invalid-capacity":
            return "Capacity must be a whole number greater than zero.";
        case "missing-schools":
            return "Select at least one eligible school or choose All Schools.";
        case "invalid-schools":
            return "One or more selected schools are not valid.";
        case "school-assignment-failed":
            return "The eligible schools could not be saved. Please try again.";
        case "create-failed":
            return "The event could not be created. Please try again.";
        case "event-content-too-long":
            return "Requirements, agenda, and additional instructions must each be 15,000 characters or fewer.";
        case "invalid-contact-email":
            return "Enter a valid event contact email address.";
        case "invalid-resource-url":
            return "The resource link must begin with http:// or https://.";
        case "invalid-banner-type":
            return "The banner must be a JPG, PNG, or WebP image.";
        case "banner-too-large":
            return "The banner image must be 5 MB or smaller.";
        case "banner-upload-failed":
            return "The banner image could not be uploaded. Please try again.";
        case "invalid-event-type":
            return "Select a valid event type.";
        case "invalid-timezone":
            return "Select a valid event timezone.";
        default:
            return null;
    }
}
