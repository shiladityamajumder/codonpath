"""How answers from several transcripts of one gene are put together."""

from app.modules.search.changes import ChangeAnswer, combine
from app.modules.search.schemas import Suggestion, SuggestionKind


def variant(identifier: str) -> Suggestion:
    return Suggestion(
        kind=SuggestionKind.VARIANT, identifier=identifier, title=identifier, context=None
    )


def found(*answers: ChangeAnswer) -> list[str]:
    return [suggestion.identifier for suggestion in combine(answers).suggestions]


NOTHING = ChangeAnswer(message="Position 179 is threonine.")
REPORTED = ChangeAnswer([variant("reported")])
CALCULATED = ChangeAnswer([variant("calculated")], is_calculated=True)


def test_another_transcript_can_know_the_name():
    assert found(NOTHING, REPORTED) == ["reported"]
    assert found(NOTHING, CALCULATED) == ["calculated"]


def test_explains_with_the_main_transcript_when_nothing_is_found():
    other = ChangeAnswer(message="Something else.")
    assert combine([NOTHING, other]).message == "Position 179 is threonine."


def test_variants_in_clinvar_come_first():
    assert found(CALCULATED, REPORTED) == ["reported", "calculated"]


def test_another_transcript_adds_no_calculated_change_to_a_reported_one():
    assert found(REPORTED, CALCULATED) == ["reported"]
    assert found(CALCULATED, ChangeAnswer([variant("second")], is_calculated=True)) == [
        "calculated"
    ]


def test_the_same_variant_is_listed_once():
    assert found(REPORTED, REPORTED) == ["reported"]
