"""Shared browser contracts for approval state and public appointment choices."""
import re


def assert_marketing_review_state(marketing, publication, source_record=None):
    revision = marketing['revision']
    assert re.fullmatch(r'[a-f0-9]{64}', revision), 'Missing current marketing revision'
    record = source_record if source_record is not None else {
        'contentRevision': marketing['recordedRevision'], 'approvals': marketing['approvals']}
    assert marketing['recordedRevision'] == record['contentRevision']
    assert marketing['approvals'] == record['approvals']
    approved = record['contentRevision'] == revision and all(
        record['approvals'].get(category, {}).get('status') == 'approved'
        and isinstance(record['approvals'][category].get('reviewer'), str)
        and record['approvals'][category]['reviewer'].strip()
        and isinstance(record['approvals'][category].get('evidence'), str)
        and record['approvals'][category]['evidence'].strip()
        and record['approvals'][category].get('reviewedRevision') == revision
        for category in ('clinical', 'operational', 'publication'))
    approved = bool(approved)
    assert marketing['publicationApproved'] is approved, 'Approval report must match revision-specific evidence'
    production_policy = publication['context'] == 'production' or publication['indexingEnabled']
    rendered = approved or not production_policy
    assert marketing['candidateRendered'] is rendered, 'Pending copy must stay out of a production-policy build'
    if source_record is not None and not approved:
        assert source_record.get('pendingRevision') == revision, 'Pending revision record is stale'
        assert source_record.get('pendingPublication', {}).get('status') == 'pending'
    return {'publicationApproved': approved, 'candidateRendered': rendered, 'revision': revision}


def assert_starting_options(page, slug):
    block = page.locator('[data-starting-costs]').first
    assert block.count() == 1, 'Distinct starting options absent'
    expected = {
        'complimentary-introduction': (r'10.minute', r'(?:phone|virtual)'),
        'short-consultation': (r'26.minute', r'30.minute'),
    }
    if slug in ('marriage-and-couples-therapy-counseling', 'how-to-start-therapy'):
        expected['couples-hour-consultation'] = (r'53.minute', r'(?:one.hour|1.hour)', r'couples')
        expected['reduced-cost-program'] = (r'Couples and Family Care Program', r'reduced.cost')
    if slug != 'marriage-and-couples-therapy-counseling':
        expected['individual-evaluation'] = (r'individual evaluation', r'insurance')
    for option, terms in expected.items():
        card = block.locator('[data-care-option="'+option+'"]')
        assert card.count() == 1, 'Missing distinct care option: '+option
        text = card.inner_text()
        assert card.locator('[data-care-price]').count() == 0 and not re.search(r'\$\d', text), 'Unexpected public price: '+option
        assert all(re.search(term, text, re.I) for term in terms), (option, text)
        if option == 'couples-hour-consultation':
            assert re.search(r'Choose this or the 26.minute consultation', text, re.I), 'Both initial consultation lengths must remain available'
            assert re.search(r'Separate partner evaluations still follow', text, re.I), 'Partner assessments must remain part of the couples sequence'
            assert re.search(r'does not enroll.*reduced.cost program', text, re.I | re.S), 'Introductory booking must remain separate from program enrollment'
            assert not re.search(r'required short|not assume.*replace', text, re.I | re.S), 'Obsolete mandatory-short-only consultation rule'
        if option == 'reduced-cost-program':
            assert re.search(r'New and existing clients', text, re.I), 'Existing clients must be able to request a place'
            link = card.get_by_role('link', name='Join the Program Waitlist', exact=True)
            assert link.count() == 1 and link.get_attribute('href') == '/couples-family-care-program/', 'Program action must use the waitlist'
            assert re.search(r'separate from booking an introductory consultation', text, re.I), 'Program and introductory booking are conflated'
    assert not block.locator('form,input,textarea').count(), 'Appointment options must not collect contact or clinical data'
