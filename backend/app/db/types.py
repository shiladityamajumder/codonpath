"""Column types and value lists shared by several tables."""

from enum import StrEnum

from sqlalchemy import Enum

CHROMOSOMES = (*(str(number) for number in range(1, 23)), "X", "Y", "MT")


def one_of(values: type[StrEnum] | tuple[str, ...], name: str) -> Enum:
    """Text that only accepts the listed values.

    Stored as text with a CHECK constraint, because adding a value to a native PostgreSQL enum is
    awkward in a migration.
    """
    if isinstance(values, tuple):
        return Enum(*values, name=name, native_enum=False, create_constraint=True)
    return Enum(
        values,
        name=name,
        native_enum=False,
        create_constraint=True,
        values_callable=lambda members: [member.value for member in members],
    )
