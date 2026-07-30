import { ArrayNotEmpty, IsArray, IsString, registerDecorator } from 'class-validator';
import type { ValidationArguments, ValidationOptions } from 'class-validator';

function IsHttpUrl(validationOptions?: ValidationOptions): PropertyDecorator {
  return (object, propertyName): void => {
    registerDecorator({
      name: 'isHttpUrl',
      target: object.constructor,
      propertyName: propertyName.toString(),
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string') {
            return false;
          }

          try {
            const parsed = new URL(value);
            return (
              (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
              parsed.hostname.length > 0
            );
          } catch {
            return false;
          }
        },
        defaultMessage(args: ValidationArguments): string {
          return `${args.property} must contain only valid HTTP or HTTPS URLs`;
        },
      },
    });
  };
}

export class CreateJobDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  @IsHttpUrl({ each: true })
  urls!: string[];
}
