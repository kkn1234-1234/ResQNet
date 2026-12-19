terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.0" }
  }
}
variable "region" {
  default = "ap-south-1"
}
provider "aws" {
  region = var.region
}
variable "private_subnets" {
  type = list(string)
}
variable "database_security_group" {
  type = string
}
resource "aws_db_subnet_group" "exercise" {
  subnet_ids = var.private_subnets
}
resource "aws_db_instance" "exercise" {
  identifier = "resqnet-training"
  engine = "postgres"
  engine_version = "16"
  instance_class = "db.t4g.micro"
  allocated_storage = 20
  db_name = "resqnet"
  username = "exercise_admin"
  manage_master_user_password = true
  publicly_accessible = false
  storage_encrypted = true
  deletion_protection = true
  backup_retention_period = 7
  db_subnet_group_name = aws_db_subnet_group.exercise.name
  vpc_security_group_ids = [var.database_security_group]
}
